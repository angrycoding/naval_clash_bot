import CellType from '../../../shared/CellType';
import ClientToServerEvents from '../../../shared/ClientToServerEvents';
import GameState, { GameStatus } from '../../../shared/GameState';
import Map from '../../../shared/Map';
import ServerToClientEvents from '../../../shared/ServerToClientEvents';
import ShotResult from '../../../shared/ShotResult';
import generateUniqueId from '../../../shared/generateUniqueId';
import getRandomInt from '../../../shared/getRandomInt';
import { convertNewMapToOld, convertOldMapToNew, generateMap, indexOffset, makeShot } from '../../../shared/mapUtils';
import i18n from './i18n';

export const BOT_USER_ID = 'bot';

const MIN_SHOT_DELAY_MS = 1000;
const MAX_SHOT_DELAY_MS = 2500;
const REPLAY_DELAY_MS = 1000;

type Emit = <E extends keyof ServerToClientEvents>(event: E, ...args: Parameters<ServerToClientEvents[E]>) => void;

const getRandomItem = <T>(items: T[]): T => items[getRandomInt(0, items.length - 1)];

const getNeighbours = (index: number): number[] => [
	indexOffset(index, -1, 0),
	indexOffset(index, 1, 0),
	indexOffset(index, 0, -1),
	indexOffset(index, 0, 1)
].filter(Number.isFinite);

// Bot plays fair: he looks only at the cells that are already open
export const chooseShot = (map: Map, parity: number): number => {

	const isClosed = (index: number) => ![CellType.SEA, CellType.HIT].includes(map[index]);
	const isHit = (index: number) => map[index] === CellType.HIT;
	const isSameRow = (a: number, b: number) => Math.floor(a / 10) === Math.floor(b / 10);
	const closed = Array.from({ length: 100 }, (_, index) => index).filter(isClosed);

	// finish off the damaged ship, there are no closed cells around the dead one
	const targets = closed.filter(index => getNeighbours(index).some(hit => {
		if (!isHit(hit)) return false;
		const nextHit = getNeighbours(hit).find(isHit);
		return nextHit === undefined || isSameRow(hit, nextHit) === isSameRow(hit, index);
	}));
	if (targets.length) return getRandomItem(targets);

	// all the ships except of the smallest ones occupy cells of both colors
	const sameColor = closed.filter(index => (index % 10 + Math.floor(index / 10)) % 2 === parity);
	return getRandomItem(sameColor.length ? sameColor : closed);

}

// Replaces both server and the enemy, so the rest of the game doesn't know that it plays with the bot
class Bot {

	private userMap: Map = {};
	private botMap: Map = {};
	private isBotTurn = false;
	private parity = 0;
	private timer = 0;

	constructor(private emit: Emit) {}

	private schedule = (callback: () => void, delay: number) => {
		window.clearTimeout(this.timer);
		this.timer = window.setTimeout(callback, delay);
	}

	private scheduleShot = () => {
		this.schedule(this.shoot, getRandomInt(MIN_SHOT_DELAY_MS, MAX_SHOT_DELAY_MS));
	}

	private shoot = () => {
		if (!this.isBotTurn) return;
		const index = chooseShot(this.userMap, this.parity);
		const result = makeShot(this.userMap, index);
		if (result === ShotResult.HIT_SEA || result === ShotResult.GAME_OVER) this.isBotTurn = false;
		else this.scheduleShot();
		this.emit('shot', BOT_USER_ID, index);
	}

	private startGame = (map: Map, userId: string, whosTurn?: string) => {

		const botMap = convertNewMapToOld(generateMap());
		whosTurn = whosTurn || getRandomItem([userId, BOT_USER_ID]);

		this.userMap = convertOldMapToNew(map);
		this.botMap = convertOldMapToNew(botMap);
		this.parity = getRandomInt(0, 1);
		this.isBotTurn = (whosTurn === BOT_USER_ID);

		const gameState: GameState = {
			replayId: generateUniqueId(),
			watchDog: 0,
			status: GameStatus.ACTIVE,
			whosTurn,
			users: {
				[userId]: { map, userName: '' },
				[BOT_USER_ID]: { map: botMap, userName: i18n('BOT_NAME') }
			}
		};

		this.schedule(() => {
			this.emit('startGameResponse', gameState);
			if (this.isBotTurn) this.scheduleShot();
		}, 0);

	}

	private onUserShot = (index: number) => {
		if (this.isBotTurn) return;
		if (makeShot(this.botMap, index) !== ShotResult.HIT_SEA) return;
		this.isBotTurn = true;
		this.scheduleShot();
	}

	// returns false if this message is not for the bot
	handle = <E extends keyof ClientToServerEvents>(event: E, args: Parameters<ClientToServerEvents[E]>): boolean => {

		if (event === 'startGameRequest') {
			const [map, userId, , withUserId, whosTurn] = args as Parameters<ClientToServerEvents['startGameRequest']>;
			if (withUserId !== BOT_USER_ID) return false;
			this.startGame(map, userId, whosTurn);
			return true;
		}

		if (event === 'shot') {
			const [, toUserId, index] = args as Parameters<ClientToServerEvents['shot']>;
			if (toUserId !== BOT_USER_ID) return false;
			this.onUserShot(index);
			return true;
		}

		if (event === 'readyToReplayRequest') {
			const [replayId, , withUserId] = args as Parameters<ClientToServerEvents['readyToReplayRequest']>;
			if (withUserId !== BOT_USER_ID) return false;
			this.schedule(() => this.emit('readyToReplayResponse', replayId, BOT_USER_ID), REPLAY_DELAY_MS);
			return true;
		}

		return false;

	}

}

export default Bot;
