// Protocol test against the running worker: node test/e2e.mjs [ws://localhost:3495/api/]
// Requires Node.js 22+
import assert from 'node:assert/strict';

const URL = process.argv[2] || 'ws://localhost:3495/api/';
// the same as in: wrangler dev --var STATS_PASSWORD:local-test
const STATS_PASSWORD = 'local-test';
const RUN = Math.random().toString(36).slice(2);
const MAP = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 4]));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const connect = async(name, { isDead = false, telegram } = {}) => {
	const userId = `${name}-${RUN}`;
	const socket = new WebSocket(URL);
	const inbox = [];
	socket.onmessage = ({ data }) => {
		const message = (data === 'pong' ? ['pong'] : JSON.parse(data));
		if (message[0] !== 'areYouHere') inbox.push(message);
		else if (!isDead) send('iAmHere', message[1]);
	};
	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
	const send = (...message) => socket.send(JSON.stringify(message));
	send('hello', { persistentUserId: `device-${name}-${RUN}`, userId, userName: name, locale: 'en', telegram });
	return {
		userId, socket, send, inbox,
		next: async(event) => {
			for (let c = 0; c < 400; c++) {
				const index = inbox.findIndex(message => message[0] === event);
				if (index !== -1) return inbox.splice(index, 1)[0].slice(1);
				await sleep(20);
			}
			throw new Error(`${name}: no ${event}`);
		},
		close: async() => { socket.close(); await sleep(200); }
	};
};

const test = async(title, callback) => {
	await callback();
	console.info('ok -', title);
};

await test('ping', async() => {
	const a = await connect('a');
	a.socket.send('ping');
	await a.next('pong');
	await a.close();
});

await test('random game, shots, replay', async() => {
	const [a, b] = [await connect('a'), await connect('b')];
	a.send('startGameRequest', MAP, a.userId, '', '', '');
	b.send('startGameRequest', MAP, b.userId, '', '', '');
	const [stateA] = await a.next('startGameResponse');
	const [stateB] = await b.next('startGameResponse');
	assert.deepEqual(stateA, stateB);
	assert.deepEqual(Object.keys(stateA.users).sort(), [a.userId, b.userId].sort());
	assert.equal(stateA.users[a.userId].userName, 'a');
	assert.deepEqual(stateA.users[a.userId].map, MAP);

	a.send('shot', a.userId, b.userId, 42);
	assert.deepEqual(await b.next('shot'), [a.userId, 42]);

	// foreign user id and incorrect cell are ignored
	a.send('shot', b.userId, a.userId, 1);
	a.send('shot', a.userId, b.userId, 100);
	await sleep(200);
	assert.equal(a.inbox.length + b.inbox.length, 0);

	const { replayId } = stateA;
	a.send('readyToReplayRequest', replayId, a.userId, b.userId);
	b.send('readyToReplayRequest', replayId, b.userId, a.userId);
	assert.deepEqual(await a.next('readyToReplayResponse'), [replayId, b.userId]);
	assert.deepEqual(await b.next('readyToReplayResponse'), [replayId, a.userId]);

	a.send('startGameRequest', MAP, a.userId, replayId, b.userId, b.userId);
	b.send('startGameRequest', MAP, b.userId, replayId, a.userId, b.userId);
	assert.equal((await a.next('startGameResponse'))[0].whosTurn, b.userId);
	assert.equal((await b.next('startGameResponse'))[0].whosTurn, b.userId);
	await a.close(); await b.close();
});

await test('game with a friend is not mixed with random players', async() => {
	const [a, b, c] = [await connect('a'), await connect('b'), await connect('c')];
	const inviteId = `invite-${RUN}`;
	c.send('startGameRequest', MAP, c.userId, '', '', '');
	a.send('inviteRequest', a.userId, inviteId);
	b.send('inviteRequest', b.userId, inviteId);
	const [state] = await a.next('inviteResponse');
	assert.deepEqual(await b.next('inviteResponse'), [state]);
	assert.equal(state.replayId, inviteId);
	a.send('startGameRequest', MAP, a.userId, inviteId, b.userId, state.whosTurn);
	b.send('startGameRequest', MAP, b.userId, inviteId, a.userId, state.whosTurn);
	await a.next('startGameResponse');
	await b.next('startGameResponse');
	assert.equal(c.inbox.length, 0);
	await a.close(); await b.close(); await c.close();
});

await test('shot is delivered after reconnect', async() => {
	const [a, b] = [await connect('a'), await connect('b')];
	a.send('startGameRequest', MAP, a.userId, '', '', '');
	b.send('startGameRequest', MAP, b.userId, '', '', '');
	await a.next('startGameResponse');
	await b.next('startGameResponse');
	await b.close();
	a.send('shot', a.userId, b.userId, 7);
	await sleep(200);
	const b2 = await connect('b');
	assert.deepEqual(await b2.next('shot'), [a.userId, 7]);
	b2.send('shot', b2.userId, a.userId, 8);
	assert.deepEqual(await a.next('shot'), [b2.userId, 8]);
	await a.close(); await b2.close();
});

await test('abandoned replay does not block random game', async() => {
	const [a, b] = [await connect('a'), await connect('b')];
	a.send('startGameRequest', MAP, a.userId, 'old-replay', 'gone', a.userId);
	await sleep(100);
	a.send('startGameRequest', MAP, a.userId, '', '', '');
	b.send('startGameRequest', MAP, b.userId, '', '', '');
	await a.next('startGameResponse');
	await b.next('startGameResponse');
	await a.close(); await b.close();
});

await test('player who does not answer is skipped', async() => {
	const dead = await connect('dead', { isDead: true });
	dead.send('startGameRequest', MAP, dead.userId, '', '', '');
	await sleep(100);
	const a = await connect('a');
	a.send('startGameRequest', MAP, a.userId, '', '', '');
	await sleep(500);
	const b = await connect('b');
	b.send('startGameRequest', MAP, b.userId, '', '', '');
	const [state] = await a.next('startGameResponse');
	assert.deepEqual(await b.next('startGameResponse'), [state]);
	assert.deepEqual(Object.keys(state.users).sort(), [a.userId, b.userId].sort());
	assert.equal(dead.inbox.length, 0);
	await a.close(); await b.close();
});

await test('player who started game with the bot is not matched', async() => {
	const [a, b] = [await connect('a'), await connect('b')];
	a.send('startGameRequest', MAP, a.userId, '', '', '');
	await sleep(100);
	a.send('botGameStarted');
	await sleep(100);
	b.send('startGameRequest', MAP, b.userId, '', '', '');
	await sleep(500);
	assert.equal(a.inbox.length + b.inbox.length, 0);
	await a.close(); await b.close();
});

await test('garbage is ignored', async() => {
	const a = await connect('a');
	for (const message of ['', '{', 'null', '[]', '["shot"]', '["startGameRequest",{"x":1},"a"]', '["hasOwnProperty"]']) {
		a.socket.send(message);
	}
	a.socket.send('ping');
	await a.next('pong');
	assert.equal(a.inbox.length, 0);
	await a.close();
});

await test('statistics shows players from Telegram', async() => {
	const getRows = page => page.split('<tr>').filter(row => row.includes('<time'));
	const getPage = async() => {
		const response = await fetch(`${URL.replace(/^ws/, 'http')}stats`, {
			headers: { Authorization: `Basic ${btoa(`:${STATS_PASSWORD}`)}` }
		});
		assert.equal(response.status, 200, 'run the worker with --var STATS_PASSWORD:local-test');
		return response.text();
	};
	const id = Date.now();
	const photoUrl = `https://t.me/i/userpic/320/${RUN}.svg`;
	const phone = await connect('phone', { telegram: { id, name: `Old ${RUN}`, username: `u_${RUN}` } });
	await phone.close();
	// name was changed, the same person also plays from the computer
	const profile = { id, name: `<b>${RUN}</b>`, username: `u_${RUN}`, photoUrl };
	const [phone2, computer] = [await connect('phone', { telegram: profile }), await connect('computer', { telegram: profile })];
	const bad = await connect('bad', { telegram: { id: id + 1, name: `Bad ${RUN}`, username: '"><script>', photoUrl: `https://example.com/${RUN}.png` } });
	const browser = await connect(`browser-${RUN}`);
	await connect(`idle-${RUN}`).then(idle => idle.close());
	phone2.send('startGameRequest', MAP, phone2.userId, '', '', '');
	browser.send('startGameRequest', MAP, browser.userId, '', '', '');
	await browser.next('startGameResponse');
	bad.send('botGameStarted');
	await sleep(200);
	const page = await getPage();
	const [botGame, randomGame] = getRows(page);
	assert.ok(botGame.includes(`Bad ${RUN}`) && botGame.includes('>Бот<') && botGame.includes('С ботом'));
	assert.ok(randomGame.includes(`>@u_${RUN}<`) && randomGame.includes(photoUrl));
	assert.ok(randomGame.includes(`browser-${RUN}`) && randomGame.includes('Со случайным'));
	// once in the game and once in the list of players
	assert.equal(page.split(`>@u_${RUN}<`).length, 3);
	assert.ok(page.includes(`&#60;b&#62;${RUN}&#60;/b&#62;`) && !page.includes(`<b>${RUN}`) && !page.includes(`Old ${RUN}`));
	assert.ok(page.includes(`src="${photoUrl}"`));
	assert.ok(page.includes(`Bad ${RUN}`) && !page.includes('"><script') && !page.includes('example.com'));
	assert.ok(!page.includes(`idle-${RUN}`));
	for (const player of [phone2, computer, bad, browser]) await player.close();
});

process.exit(0);
