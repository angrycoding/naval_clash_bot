import { DurableObject } from 'cloudflare:workers';
import Settings from '../../shared/Settings';
import ServerToClientEvents from '../../shared/ServerToClientEvents';
import getRandomInt from '../../shared/getRandomInt';
import GameState, { GameStatus } from '../../shared/GameState';
import Map from '../../shared/Map';
import renderStatsPage, { LogKind, Origin, STATS_MAX_GAMES, Stats } from './statsPage';

interface Env {
	LOBBY: DurableObjectNamespace<Lobby>;
	// set with: wrangler secret put STATS_PASSWORD
	STATS_PASSWORD?: string;
}

// Stored in the WebSocket attachment, so it survives hibernation of the object.
// Attachment size is limited, that's why everything that comes from the client is limited too.
interface SocketData {
	connectedAt: number;
	country?: string;
	// how players of the next game have met each other
	gameKind?: 'friend' | 'replay';
	persistentUserId?: string;
	userName?: string;
	origin?: Origin;
	userId?: string;
	replayId?: string;
	inviteId?: string;
	map?: Map;
	// set while we are checking that both players are really online
	probe?: { id: string, time: number, isHere: boolean };
}

const MAX_MESSAGE_LENGTH = 4096;
const MAX_ID_LENGTH = 200;
const MAX_USER_NAME_LENGTH = 64;
const MAX_PHOTO_URL_LENGTH = 300;
const SHIP_CELLS_COUNT = 20;

// how long to keep shots made while the enemy was reconnecting
const MISSED_SHOT_TTL_MS = 1000 * 60;

// Client pings every 20 seconds, but browsers slow timers down
// to one per minute in background tabs
const STALE_SOCKET_MS = 1000 * 100;

// how long to wait until the player confirms that he is online
const PROBE_TIMEOUT_MS = 1000 * 3;

const STATS_DAYS = 30;

// everything that player does during this time belongs to the same visit
const VISIT_TTL_MS = 1000 * 60 * 30;

const getDay = (time = Date.now()) => new Date(time).toISOString().slice(0, 10);

const getNonEmptyString = (value: unknown): string => (
	typeof value === 'string' ? value.trim() : ''
);

const getId = (value: unknown): string => {
	const result = getNonEmptyString(value);
	return result.length <= MAX_ID_LENGTH ? result : '';
}

const getMap = (value: unknown): Map | undefined => {
	if (typeof value !== 'object' || !value) return;
	const entries = Object.entries(value);
	if (entries.length !== SHIP_CELLS_COUNT) return;
	if (!entries.every(([index, cell]) => /^\d{1,2}$/.test(index) && Number.isInteger(cell))) return;
	return Object.fromEntries(entries);
}

interface TelegramProfile {
	id: number;
	name: string;
	username: string;
	photoUrl: string;
}

// It comes from the client and is not verified, so it's good only for the statistics
const getTelegramProfile = (value: any): TelegramProfile | undefined => {
	const id = value?.id;
	if (!Number.isSafeInteger(id) || id <= 0) return;
	const username = getNonEmptyString(value.username);
	const photoUrl = getNonEmptyString(value.photoUrl);
	return {
		id,
		name: getNonEmptyString(value.name).slice(0, MAX_USER_NAME_LENGTH),
		username: /^\w{1,32}$/.test(username) ? username : '',
		// statistics page should not load pictures from the servers of strangers
		photoUrl: photoUrl.length <= MAX_PHOTO_URL_LENGTH && /^https:\/\/t\.me\/i\/userpic\/[\w/.-]+$/.test(photoUrl) ? photoUrl : ''
	};
}

const getRandomUserName = (locale: string) => {
	const names = (locale === 'ru' ? Settings.randomNamesRu : locale === 'uk' ? Settings.randomNamesUa : Settings.randomNamesEn);
	const ranks = (
		locale === 'ru' ? Settings.randomRanksRu :
		locale === 'uk' ? Settings.randomRanksUa :
		locale === 'de' ? Settings.randomRanksDe :
		locale === 'fi' ? Settings.randomRanksFi :
		locale === 'nl' ? Settings.randomRanksNl :
		Settings.randomRanksEn
	);
	return [names[getRandomInt(0, names.length - 1)], ranks[getRandomInt(0, ranks.length - 1)]].join(' ');
}

const getData = (socket: WebSocket): SocketData => socket.deserializeAttachment();

const updateData = (socket: WebSocket, data: Partial<SocketData>) => {
	socket.serializeAttachment({ ...getData(socket), ...data });
}

const emit = <E extends keyof ServerToClientEvents>(
	socket: WebSocket, event: E, ...args: Parameters<ServerToClientEvents[E]>
) => {
	try { socket.send(JSON.stringify([event, ...args])); }
	catch (e) {}
}

// Single instance knows about all the players
export class Lobby extends DurableObject<Env> {

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		// answered by the runtime, without waking the object up
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS missed_shots (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			time INTEGER NOT NULL,
			to_user_id TEXT NOT NULL,
			from_user_id TEXT NOT NULL,
			cell INTEGER NOT NULL
		)`);
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS stats_players (
			player TEXT NOT NULL,
			day TEXT NOT NULL,
			country TEXT NOT NULL,
			searched INTEGER NOT NULL DEFAULT 0,
			played INTEGER NOT NULL DEFAULT 0,
			PRIMARY KEY (player, day)
		) WITHOUT ROWID`);
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS stats_days (
			day TEXT PRIMARY KEY,
			random_games INTEGER NOT NULL DEFAULT 0,
			friend_games INTEGER NOT NULL DEFAULT 0,
			replays INTEGER NOT NULL DEFAULT 0,
			max_online INTEGER NOT NULL DEFAULT 0
		) WITHOUT ROWID`);
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS stats_bot_games (
			day TEXT PRIMARY KEY,
			games INTEGER NOT NULL
		) WITHOUT ROWID`);
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS stats_telegram (
			player TEXT PRIMARY KEY,
			telegram_id INTEGER NOT NULL,
			name TEXT NOT NULL,
			username TEXT NOT NULL,
			photo_url TEXT NOT NULL
		) WITHOUT ROWID`);
		// not only games: also those who came and didn't play, player2 is empty if there was no enemy
		ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS stats_games (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			time INTEGER NOT NULL,
			kind TEXT NOT NULL,
			player1 TEXT NOT NULL,
			name1 TEXT NOT NULL,
			country1 TEXT NOT NULL,
			player2 TEXT NOT NULL DEFAULT '',
			name2 TEXT NOT NULL DEFAULT '',
			country2 TEXT NOT NULL DEFAULT '',
			origin1 TEXT NOT NULL DEFAULT '',
			origin2 TEXT NOT NULL DEFAULT ''
		)`);
		// table could be created before these columns were added
		if (!ctx.storage.sql.exec('SELECT * FROM stats_games LIMIT 0').columnNames.includes('origin1')) {
			ctx.storage.sql.exec("ALTER TABLE stats_games ADD COLUMN origin1 TEXT NOT NULL DEFAULT ''");
			ctx.storage.sql.exec("ALTER TABLE stats_games ADD COLUMN origin2 TEXT NOT NULL DEFAULT ''");
		}
		ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS stats_games_player1 ON stats_games (player1)');
		ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS stats_games_player2 ON stats_games (player2)');
	}

	async fetch(request: Request): Promise<Response> {
		const { 0: client, 1: server } = new WebSocketPair();
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({
			connectedAt: Date.now(),
			country: request.headers.get('CF-IPCountry') || 'XX'
		});
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {

		if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH) return;

		let payload: unknown;
		try { payload = JSON.parse(message); }
		catch (e) { return; }
		if (!Array.isArray(payload)) return;

		const [event, ...args] = payload;
		if (event === 'hello') return this.onHello(socket, args[0]);
		if (!getData(socket).persistentUserId) return socket.close(1008, 'hello expected');

		if (event === 'inviteRequest') this.onInviteRequest(socket, args);
		else if (event === 'startGameRequest') this.onStartGameRequest(socket, args);
		else if (event === 'iAmHere') this.onIAmHere(socket, args);
		else if (event === 'botGameStarted') this.onBotGameStarted(socket);
		else if (event === 'shot') this.onShot(socket, args);
		else if (event === 'readyToReplayRequest') this.onReadyToReplayRequest(socket, args);

	}

	webSocketClose(socket: WebSocket) {
		try { socket.close(); }
		catch (e) {}
	}

	getStats(): Stats {
		const { sql } = this.ctx.storage;
		const since = getDay(Date.now() - (STATS_DAYS - 1) * 24 * 60 * 60 * 1000);
		return {
			online: this.getSockets().filter(({ data }) => data.persistentUserId).length,
			total: {
				players: sql.exec<{ n: number }>('SELECT COUNT(DISTINCT player) AS n FROM stats_players').one().n,
				games: sql.exec<{ n: number }>('SELECT COALESCE(SUM(random_games + friend_games + replays), 0) AS n FROM stats_days').one().n,
				botGames: sql.exec<{ n: number }>('SELECT COALESCE(SUM(games), 0) AS n FROM stats_bot_games').one().n
			},
			days: sql.exec<Stats['days'][number]>(`
				WITH first_days AS (SELECT player, MIN(day) AS first_day FROM stats_players GROUP BY player)
				SELECT
					p.day AS day,
					COUNT(*) AS players,
					SUM(f.first_day = p.day) AS newPlayers,
					SUM(p.searched AND NOT p.played) AS notMatched,
					COALESCE(d.random_games, 0) AS randomGames,
					COALESCE(d.friend_games, 0) AS friendGames,
					COALESCE(d.replays, 0) AS replays,
					COALESCE(b.games, 0) AS botGames,
					COALESCE(d.max_online, 0) AS maxOnline
				FROM stats_players p
				JOIN first_days f ON f.player = p.player
				LEFT JOIN stats_days d ON d.day = p.day
				LEFT JOIN stats_bot_games b ON b.day = p.day
				WHERE p.day >= ?
				GROUP BY p.day ORDER BY p.day DESC
			`, since).toArray(),
			countries: sql.exec<Stats['countries'][number]>(`
				SELECT country, COUNT(DISTINCT player) AS players FROM stats_players
				WHERE day >= ? GROUP BY country ORDER BY players DESC, country
			`, since).toArray(),
			games: sql.exec<Stats['games'][number]>(`
				SELECT
					g.time AS time, g.kind AS kind, g.origin1 AS origin1, g.origin2 AS origin2,
					COALESCE(NULLIF(t1.name, ''), g.name1) AS name1, g.country1 AS country1,
					COALESCE(t1.username, '') AS username1, COALESCE(t1.photo_url, '') AS photoUrl1,
					COALESCE(NULLIF(t2.name, ''), g.name2) AS name2, g.country2 AS country2,
					COALESCE(t2.username, '') AS username2, COALESCE(t2.photo_url, '') AS photoUrl2
				FROM stats_games g
				LEFT JOIN stats_telegram t1 ON t1.player = g.player1
				LEFT JOIN stats_telegram t2 ON t2.player = g.player2
				ORDER BY g.id DESC LIMIT ?
			`, STATS_MAX_GAMES).toArray()
		};
	}

	// statistics should never break the game
	private saveStats(callback: (sql: SqlStorage, day: string) => void) {
		try { callback(this.ctx.storage.sql, getDay()); }
		catch (e) { console.error('stats', e); }
	}

	// part of the id is enough to count players, but not enough to act on their behalf
	private getStatsPlayer(socket: WebSocket) {
		return getData(socket).persistentUserId!.slice(0, 24);
	}

	private saveTelegramProfile(socket: WebSocket, profile: TelegramProfile) {
		this.saveStats(sql => sql.exec(
			`INSERT INTO stats_telegram (player, telegram_id, name, username, photo_url) VALUES (?, ?, ?, ?, ?)
			ON CONFLICT (player) DO UPDATE SET
				telegram_id = excluded.telegram_id, name = excluded.name,
				username = excluded.username, photo_url = excluded.photo_url
			WHERE (telegram_id, name, username, photo_url) IS NOT
				(excluded.telegram_id, excluded.name, excluded.username, excluded.photo_url)`,
			this.getStatsPlayer(socket), profile.id, profile.name, profile.username, profile.photoUrl
		));
	}

	// Visit is one row in the log, that is changed when the player does something.
	// Row that is not a game yet, because the player didn't find the enemy.
	private getUnfinishedVisit(sql: SqlStorage, player: string) {
		return sql.exec<{ id: number, kind: string }>(
			`SELECT id, kind FROM stats_games WHERE player1 = ? AND kind IN ('visit', 'search', 'invite') AND time >= ?
			ORDER BY id DESC LIMIT 1`,
			player, Date.now() - VISIT_TTL_MS
		).toArray()[0];
	}

	private addToLog(sql: SqlStorage, kind: LogKind, ...sockets: WebSocket[]) {
		const players = sockets.flatMap(socket => {
			const { userName, country, origin } = getData(socket);
			return [this.getStatsPlayer(socket), userName || '', country || 'XX', origin || ''];
		});
		const columns = ['player1', 'name1', 'country1', 'origin1', 'player2', 'name2', 'country2', 'origin2'].slice(0, players.length);
		sql.exec(
			`INSERT INTO stats_games (time, kind, ${columns.join(', ')}) VALUES (?, ?${', ?'.repeat(columns.length)})`,
			Date.now(), kind, ...players
		);
	}

	private saveVisit(socket: WebSocket) {
		this.saveStats(sql => {
			// client says hello every time when connection is restored
			const player = this.getStatsPlayer(socket);
			const since = Date.now() - VISIT_TTL_MS;
			const isKnown = sql.exec(
				`SELECT 1 FROM stats_games WHERE player1 = ? AND time >= ?
				UNION ALL SELECT 1 FROM stats_games WHERE player2 = ? AND time >= ? LIMIT 1`,
				player, since, player, since
			).toArray().length;
			if (!isKnown) return this.addToLog(sql, 'visit', socket);
			// opened the game, and then the link from a friend
			const visit = getData(socket).origin === 'link' && this.getUnfinishedVisit(sql, player);
			if (visit) sql.exec("UPDATE stats_games SET origin1 = 'link' WHERE id = ? AND origin1 <> 'link'", visit.id);
		});
	}

	private saveWaiting(socket: WebSocket, kind: 'search' | 'invite') {
		this.saveStats(sql => {
			const visit = this.getUnfinishedVisit(sql, this.getStatsPlayer(socket));
			if (!visit) this.addToLog(sql, kind, socket);
			else if (visit.kind !== kind) sql.exec('UPDATE stats_games SET kind = ? WHERE id = ?', kind, visit.id);
		});
	}

	private saveGame(kind: 'random' | 'friend' | 'replay' | 'bot', ...sockets: WebSocket[]) {
		this.saveStats(sql => {
			let hasWaited = false;
			for (const socket of sockets) {
				const visit = this.getUnfinishedVisit(sql, this.getStatsPlayer(socket));
				if (!visit) continue;
				hasWaited = (hasWaited || visit.kind !== 'visit');
				sql.exec('DELETE FROM stats_games WHERE id = ?', visit.id);
			}
			this.addToLog(sql, kind === 'bot' && hasWaited ? 'waitedThenBot' : kind, ...sockets);
		});
	}

	private savePlayer(socket: WebSocket, flag?: 'searched' | 'played') {
		this.saveStats((sql, day) => {
			const { country } = getData(socket);
			const player = this.getStatsPlayer(socket);
			sql.exec(
				'INSERT INTO stats_players (player, day, country) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
				player, day, country || 'XX'
			);
			if (flag) sql.exec(
				`UPDATE stats_players SET ${flag} = 1 WHERE player = ? AND day = ? AND ${flag} = 0`,
				player, day
			);
		});
	}

	private getSockets(): Array<{ socket: WebSocket, data: SocketData }> {
		return this.ctx.getWebSockets().filter(socket => {
			if (socket.readyState !== WebSocket.OPEN) return false;
			const lastSeen = Math.max(
				getData(socket).connectedAt,
				this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() || 0
			);
			if (Date.now() - lastSeen <= STALE_SOCKET_MS) return true;
			socket.close(1001, 'stale');
			return false;
		}).map(socket => ({ socket, data: getData(socket) }));
	}

	private findEnemy(socket: WebSocket, predicate: (data: SocketData) => boolean) {
		const { persistentUserId } = getData(socket);
		return this.getSockets().find(({ data }) => (
			data.persistentUserId &&
			data.persistentUserId !== persistentUserId &&
			predicate(data)
		));
	}

	private onHello(socket: WebSocket, auth: any) {

		const persistentUserId = getId(auth?.persistentUserId);
		if (!persistentUserId) return socket.close(1008, 'persistentUserId expected');

		const userId = getId(auth?.userId);
		const userName = (
			getNonEmptyString(auth?.userName).slice(0, MAX_USER_NAME_LENGTH) ||
			getRandomUserName(getNonEmptyString(auth?.locale).toLowerCase())
		);

		const origin = (['link', 'direct'] as const).find(origin => origin === auth?.openedBy);
		updateData(socket, { persistentUserId, userName, userId, origin });
		this.savePlayer(socket);
		const telegramProfile = getTelegramProfile(auth?.telegram);
		if (telegramProfile) this.saveTelegramProfile(socket, telegramProfile);
		this.saveVisit(socket);
		this.saveStats((sql, day) => sql.exec(
			`INSERT INTO stats_days (day, max_online) VALUES (?, ?)
			ON CONFLICT (day) DO UPDATE SET max_online = excluded.max_online WHERE excluded.max_online > max_online`,
			day, this.getSockets().filter(({ data }) => data.persistentUserId).length
		));
		if (!userId) return;

		// client reconnected, but the previous connection is not closed yet
		for (const { socket: other, data } of this.getSockets()) {
			if (other === socket) continue;
			if (data.persistentUserId !== persistentUserId || data.userId !== userId) continue;
			other.close(1000, 'replaced');
		}

		const missedShots = this.ctx.storage.sql.exec<{ from_user_id: string, cell: number }>(
			'SELECT from_user_id, cell FROM missed_shots WHERE to_user_id = ? AND time >= ? ORDER BY id',
			userId, Date.now() - MISSED_SHOT_TTL_MS
		).toArray();

		if (!missedShots.length) return;
		for (const shot of missedShots) emit(socket, 'shot', shot.from_user_id, shot.cell);
		this.ctx.storage.sql.exec('DELETE FROM missed_shots WHERE to_user_id = ?', userId);
	}

	// sent by client when he is waiting for friend's connection
	private onInviteRequest(socket: WebSocket, args: unknown[]) {

		const fromUserId = getId(args[0]);
		const inviteId = getId(args[1]);
		if (!fromUserId || !inviteId) return;

		// player could wait for the random enemy before, and shouldn't be matched with him anymore
		updateData(socket, { userId: fromUserId, inviteId, map: undefined, replayId: undefined, probe: undefined });
		this.saveWaiting(socket, 'invite');

		const enemy = this.findEnemy(socket, data => (
			Boolean(data.userId) &&
			data.userId !== fromUserId &&
			data.inviteId === inviteId
		));

		if (!enemy) return;
		const enemyUserId = enemy.data.userId!;

		updateData(socket, { inviteId: undefined, gameKind: 'friend' });
		updateData(enemy.socket, { inviteId: undefined, gameKind: 'friend' });

		const gameState: GameState = {
			replayId: inviteId,
			watchDog: 0,
			status: GameStatus.PLACESHIPS,
			whosTurn: [fromUserId, enemyUserId][getRandomInt(0, 1)],
			users: {
				[fromUserId]: { map: {}, userName: getData(socket).userName! },
				[enemyUserId]: { map: {}, userName: enemy.data.userName! }
			}
		};

		emit(socket, 'inviteResponse', gameState);
		emit(enemy.socket, 'inviteResponse', gameState);

	}

	private onStartGameRequest(socket: WebSocket, args: unknown[]) {

		const map = getMap(args[0]);
		const fromUserId = getId(args[1]);
		const replayId = getId(args[2]);
		const withUserId = getId(args[3]);
		const whosTurn = getId(args[4]);
		if (!map || !fromUserId) return;

		if (replayId && withUserId && [fromUserId, withUserId].includes(whosTurn)) {
			updateData(socket, { userId: fromUserId, map, replayId, inviteId: undefined, probe: undefined });
			const enemy = this.findEnemy(socket, data => (
				data.replayId === replayId &&
				Boolean(data.map) &&
				data.userId === withUserId
			));
			if (enemy) this.startBattle(socket, enemy.socket, whosTurn);
			return;
		}

		// replayId and inviteId could be left from the previous game that was never started
		updateData(socket, { userId: fromUserId, map, replayId: undefined, inviteId: undefined, probe: undefined, gameKind: undefined });
		this.savePlayer(socket, 'searched');
		this.saveWaiting(socket, 'search');
		this.findRandomEnemy(socket);

	}

	// Connection could be already dead, but server doesn't know about it yet (phone was locked,
	// app was closed), so the battle is started only after both players confirm that they are online
	private findRandomEnemy(socket: WebSocket) {

		const now = Date.now();
		const { userId } = getData(socket);
		const enemy = this.getSockets().find(({ socket: other, data }) => (
			other !== socket && data.map && data.userId !== userId && !data.inviteId && !data.replayId &&
			(!data.probe || now - data.probe.time > PROBE_TIMEOUT_MS * 2)
		));
		if (!enemy) return;

		const id = crypto.randomUUID();
		for (const player of [enemy.socket, socket]) {
			updateData(player, { probe: { id, time: now, isHere: false } });
			emit(player, 'areYouHere', id);
		}
		setTimeout(() => this.onProbeTimeout(id), PROBE_TIMEOUT_MS);

	}

	private getProbed(id: string) {
		return this.getSockets().filter(({ data }) => data.probe?.id === id);
	}

	private onIAmHere(socket: WebSocket, args: unknown[]) {
		const { probe } = getData(socket);
		if (!probe || probe.id !== args[0]) return;
		updateData(socket, { probe: { ...probe, isHere: true } });
		const players = this.getProbed(probe.id);
		if (players.length === 2 && players.every(({ data }) => data.probe!.isHere)) {
			this.startBattle(players[0].socket, players[1].socket);
		}
	}

	private onProbeTimeout(id: string) {
		const players = this.getProbed(id);
		// client reconnects and repeats his request if he is still alive
		for (const { socket, data } of players) {
			if (!data.probe!.isHere) socket.close(1001, 'no answer');
		}
		for (const { socket, data } of players) {
			if (!data.probe!.isHere) continue;
			updateData(socket, { probe: undefined });
			this.findRandomEnemy(socket);
		}
	}

	private startBattle(socket1: WebSocket, socket2: WebSocket, whosTurn?: string) {

		const data1 = getData(socket1);
		const data2 = getData(socket2);
		const userIds = [data1.userId!, data2.userId!];

		const gameState: GameState = {
			replayId: crypto.randomUUID(),
			watchDog: 0,
			status: GameStatus.ACTIVE,
			whosTurn: whosTurn || userIds[getRandomInt(0, 1)],
			users: {
				[userIds[0]]: { map: data1.map!, userName: data1.userName! },
				[userIds[1]]: { map: data2.map!, userName: data2.userName! }
			}
		};

		for (const socket of [socket1, socket2]) {
			updateData(socket, { map: undefined, replayId: undefined, probe: undefined, gameKind: undefined });
			emit(socket, 'startGameResponse', gameState);
			this.savePlayer(socket, 'played');
		}

		// one of the players could reconnect in the meantime and lose his gameKind
		const gameKind = data1.gameKind || data2.gameKind || (whosTurn ? 'friend' : 'random');
		const column = ({ random: 'random_games', friend: 'friend_games', replay: 'replays' } as const)[gameKind];
		this.saveStats((sql, day) => sql.exec(
			`INSERT INTO stats_days (day, ${column}) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET ${column} = ${column} + 1`,
			day
		));
		this.saveGame(gameKind, socket1, socket2);

	}

	// game itself is played on the client
	private onBotGameStarted(socket: WebSocket) {
		updateData(socket, {
			map: undefined, replayId: undefined, inviteId: undefined, probe: undefined, gameKind: undefined
		});
		this.savePlayer(socket);
		this.saveStats((sql, day) => sql.exec(
			'INSERT INTO stats_bot_games (day, games) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET games = games + 1',
			day
		));
		this.saveGame('bot', socket);
	}

	private onShot(socket: WebSocket, args: unknown[]) {

		const fromUserId = getId(args[0]);
		const toUserId = getId(args[1]);
		const index = args[2];
		if (!fromUserId || !toUserId || fromUserId === toUserId) return;
		if (getData(socket).userId !== fromUserId) return;
		if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > 99) return;

		// not findEnemy: random game is possible between two tabs of the same browser
		const enemy = this.getSockets().find(({ data }) => data.userId === toUserId);
		if (enemy) return emit(enemy.socket, 'shot', fromUserId, index);

		const now = Date.now();
		this.ctx.storage.sql.exec('DELETE FROM missed_shots WHERE time < ?', now - MISSED_SHOT_TTL_MS);
		this.ctx.storage.sql.exec(
			'INSERT INTO missed_shots (time, to_user_id, from_user_id, cell) VALUES (?, ?, ?, ?)',
			now, toUserId, fromUserId, index
		);

	}

	// sent by client when he wants to play with same player again
	private onReadyToReplayRequest(socket: WebSocket, args: unknown[]) {

		const replayId = getId(args[0]);
		const fromUserId = getId(args[1]);
		const withUserId = getId(args[2]);
		if (!replayId || !fromUserId || !withUserId || fromUserId === withUserId) return;
		if (getData(socket).userId !== fromUserId) return;

		updateData(socket, { replayId });
		const enemy = this.findEnemy(socket, data => (
			data.replayId === replayId && data.userId === withUserId
		));
		if (!enemy) return;

		updateData(socket, { replayId: undefined, gameKind: 'replay' });
		updateData(enemy.socket, { replayId: undefined, gameKind: 'replay' });
		emit(socket, 'readyToReplayResponse', replayId, withUserId);
		emit(enemy.socket, 'readyToReplayResponse', replayId, fromUserId);

	}

}

const isStatsPassword = async(request: Request, password: string): Promise<boolean> => {
	const [type, credentials] = (request.headers.get('Authorization') || '').split(' ');
	if (type !== 'Basic' || !credentials) return false;
	let actual = '';
	// user name is ignored
	try { actual = atob(credentials).split(':').slice(1).join(':'); }
	catch (e) { return false; }
	const digest = (value: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
	return crypto.subtle.timingSafeEqual(await digest(actual), await digest(password));
}

const getStatsResponse = async(request: Request, env: Env): Promise<Response> => {
	if (!env.STATS_PASSWORD) return new Response('STATS_PASSWORD is not set', { status: 503 });
	if (!await isStatsPassword(request, env.STATS_PASSWORD)) {
		return new Response('Password required', {
			status: 401,
			headers: { 'WWW-Authenticate': 'Basic realm="Naval Clash stats", charset="UTF-8"' }
		});
	}
	return new Response(renderStatsPage(await env.LOBBY.getByName('lobby').getStats()), {
		headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
	});
}

export default {
	async fetch(request, env) {
		const { pathname } = new URL(request.url);
		if (pathname === `${Settings.webSocketPath}stats`) return getStatsResponse(request, env);
		if (pathname !== Settings.webSocketPath) {
			return new Response('Not found', { status: 404 });
		}
		if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
			return new Response('WebSocket expected', { status: 426 });
		}
		return env.LOBBY.getByName('lobby').fetch(request);
	}
} satisfies ExportedHandler<Env>;
