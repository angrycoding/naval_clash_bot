import { expect, test } from 'telegram-mini-app-emulator/playwright';

const MY_TURN = 'Your turn';
const ENEMY_TURN = 'Enemy\'s turn';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// same format as in the links created by the bot
const createLink = () => btoa(crypto.randomUUID());

const open = (telegram, name, startParam) => telegram.open('/', {
	language: 'en-US',
	haptics: false,
	user: { first_name: name },
	...(startParam && { startParam })
});

const ready = (app) => app.getByText('I am Ready to play').click();
const waiting = (app) => app.getByText('Waiting for opponent');
const turn = (app) => app.getByText(new RegExp(`^(${MY_TURN}|${ENEMY_TURN})$`));

// two players that joined by the same link and started the game
const startGame = async(telegram) => {
	const link = createLink();
	const ivan = { telegram, app: await open(telegram, 'Ivan', link) };
	const friend = await telegram.anotherUser({ id: 777 });
	const anna = { telegram: friend, app: await open(friend, 'Anna', link) };
	await ready(ivan.app);
	await ready(anna.app);
	await expect(turn(ivan.app)).toBeVisible({ timeout: 15_000 });
	await expect(turn(anna.app)).toBeVisible();
	return { ivan, anna };
}

const shootAtSea = (app) => app.locator('body').evaluate(() => {
	const [ , enemyField ] = [...document.querySelectorAll('div')].filter(e => e.children.length >= 100);
	// ships (they are hidden) and open cells have a class name
	[...enemyField.children].slice(0, 100).find(cell => !cell.className).click();
});


test('friends play by the link', async({ telegram }) => {
	const { ivan, anna } = await startGame(telegram);

	await expect(ivan.app.getByText('Anna')).toBeVisible();
	await expect(anna.app.getByText('Ivan')).toBeVisible();

	const turns = [await turn(ivan.app).innerText(), await turn(anna.app).innerText()];
	expect(turns.sort()).toEqual([ENEMY_TURN, MY_TURN]);

	// fits in one line even if the name above is short
	for (const { app } of [ivan, anna]) {
		const lines = await turn(app).evaluate(element => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getClientRects().length;
		});
		expect(lines).toBe(1);
	}
});


// "silent": connection is dead, but server doesn't know about it and sees an open one, as often happens
// when the phone is locked. Once enemy was matched with such player and started to play with nobody
for (const [name, sleepMode] of [['closed', true], ['silent', 'silent']]) {

	test(`sleeping player is not matched until he wakes up (${name} connection)`, async({ telegram }) => {
		const friend = await telegram.anotherUser({ id: 778 });
		const sleepy = await open(telegram, 'Ivan');
		const awake = await open(friend, 'Anna');

		await ready(sleepy);
		await expect(waiting(sleepy)).toBeVisible();
		await telegram.minimize({ sleep: sleepMode });

		await ready(awake);
		await expect(waiting(awake)).toBeVisible();
		// server waits for the answer from the player for 3 seconds
		await sleep(5000);
		await expect(waiting(awake)).toBeVisible();

		await telegram.restore();
		await expect(turn(sleepy)).toBeVisible({ timeout: 15_000 });
		await expect(turn(awake)).toBeVisible();
	});

}


test('shot is delivered to the player who was offline', async({ telegram }) => {
	const { ivan, anna } = await startGame(telegram);
	const [shooter, enemy] = (await turn(ivan.app).innerText() === MY_TURN ? [ivan, anna] : [anna, ivan]);

	await enemy.telegram.setOffline(true);
	await sleep(1500);
	await shootAtSea(shooter.app);
	await sleep(1500);
	await expect(turn(enemy.app)).toHaveText(ENEMY_TURN);

	await enemy.telegram.setOffline(false);
	await expect(turn(enemy.app)).toHaveText(MY_TURN, { timeout: 15_000 });
});


test('friend is invited from the waiting screen', async({ telegram }) => {
	const getShips = (app) => app.locator('svg path').first().getAttribute('d');

	const ivan = await open(telegram, 'Ivan');
	await ready(ivan);
	await expect(waiting(ivan)).toBeVisible();
	const ships = await getShips(ivan);
	await ivan.getByText('Invite a friend').click();
	await expect(ivan.getByText('Waiting for a friend')).toBeVisible();

	const [ event ] = await telegram.events('web_app_open_tg_link');
	const shareUrl = new URL(event.data.path_full, 'https://t.me');
	const { searchParams } = new URL(shareUrl.searchParams.get('url'));

	// invited friend is not the same as somebody who wants to play with whoever
	const stranger = await telegram.anotherUser({ id: 779 });
	const strangerApp = await open(stranger, 'Stranger');
	await ready(strangerApp);
	await sleep(4000);
	await expect(waiting(strangerApp)).toBeVisible();

	const friend = await telegram.anotherUser({ id: 777 });
	const anna = await open(friend, 'Anna', searchParams.get('startapp'));
	await expect(ivan.getByText('Anna')).toBeVisible();
	await expect(anna.getByText('Ivan')).toBeVisible();
	// ships are where the player has placed them
	expect(await getShips(ivan)).toBe(ships);

	await ready(ivan);
	await ready(anna);
	await expect(turn(ivan)).toBeVisible();
	await expect(turn(anna)).toBeVisible();
	await expect(waiting(strangerApp)).toBeVisible();
});
