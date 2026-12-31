import ServerToClientEvents from '../../../shared/ServerToClientEvents';
import ClientToServerEvents from '../../../shared/ClientToServerEvents';
import Settings from '../../../shared/Settings';
import userLocale from './userLocale';
import TelegramApi from './TelegramApi';
import persistentUserId from './persistentUserId';
import { getTempUserId } from './tempUserId';
import inviteId from './inviteId';
import Bot from './bot';

declare const isProduction: boolean;

const PING_INTERVAL_MS = 1000 * 20;
const PONG_TIMEOUT_MS = 1000 * 10;
const MAX_RECONNECT_DELAY_MS = 1000 * 5;

// in production worker serves both client and api
const SOCKET_URL = [
	window.location.protocol === 'https:' ? 'wss://' : 'ws://',
	isProduction ? window.location.host : `${window.location.hostname}:${Settings.webSocketPort}`,
	Settings.webSocketPath
].join('');

// requests that are waiting for the enemy, server forgets about them when connection is lost
const RESPONSE_TO_REQUEST: {[event: string]: keyof ClientToServerEvents} = {
	inviteResponse: 'inviteRequest',
	startGameResponse: 'startGameRequest',
	readyToReplayResponse: 'readyToReplayRequest'
};

class Socket {

	private socket?: WebSocket;
	private reconnectAttempt = 0;
	private reconnectTimer = 0;
	private pongTimer = 0;
	private listeners: {[event: string]: Set<(...args: any[]) => void>} = {};
	private shotsQueue: any[][] = [];
	private pendingRequest?: any[];
	private bot = new Bot((event, ...args) => this.dispatch(event, args));

	constructor() {
		this.connect();
		window.setInterval(this.ping, PING_INTERVAL_MS);
		window.addEventListener('online', this.checkConnection);
		document.addEventListener('visibilitychange', this.checkConnection);
	}

	private dispatch = (event: string, args: any[]) => {
		this.listeners[event]?.forEach(listener => listener(...args));
	}

	private isOpen = () => this.socket?.readyState === WebSocket.OPEN;

	private send = (message: any[]) => this.socket?.send(JSON.stringify(message));

	private connect = () => {

		window.clearTimeout(this.reconnectTimer);
		const socket = this.socket = new WebSocket(SOCKET_URL);

		socket.onopen = () => {
			if (socket !== this.socket) return;
			this.reconnectAttempt = 0;
			this.send(['hello', {
				locale: userLocale,
				persistentUserId,
				userId: getTempUserId(),
				userName: TelegramApi.getFirstName() || new URLSearchParams(window.location.search).get('name'),
				telegram: TelegramApi.getProfile(),
				// only for statistics: link to the game with a friend, or just the game
				openedBy: inviteId ? 'link' : 'direct'
			}]);
			// user id is changed when the game is over, so skip requests from the previous game
			if (this.pendingRequest?.includes(getTempUserId())) this.send(this.pendingRequest);
			for (const shot of this.shotsQueue.splice(0)) this.send(shot);
		}

		socket.onmessage = ({ data }) => {
			if (socket !== this.socket) return;
			window.clearTimeout(this.pongTimer);
			if (data === 'pong') return;
			const [event, ...args] = JSON.parse(data);
			if (event === 'areYouHere') {
				// answer only if player is still waiting for the random game
				if (this.pendingRequest?.[0] === 'startGameRequest' && this.pendingRequest.includes(getTempUserId())) {
					this.send(['iAmHere', ...args]);
				}
				return;
			}
			if (this.pendingRequest?.[0] === RESPONSE_TO_REQUEST[event]) this.pendingRequest = undefined;
			this.dispatch(event, args);
		}

		socket.onclose = () => {
			if (socket === this.socket) this.reconnect();
		}

	}

	private reconnect = () => {
		const socket = this.socket;
		this.socket = undefined;
		socket?.close();
		window.clearTimeout(this.pongTimer);
		window.clearTimeout(this.reconnectTimer);
		const delay = Math.min(500 * 2 ** this.reconnectAttempt++, MAX_RECONNECT_DELAY_MS);
		this.reconnectTimer = window.setTimeout(this.connect, delay);
	}

	private ping = () => {
		if (!this.isOpen()) return;
		this.socket?.send('ping');
		window.clearTimeout(this.pongTimer);
		this.pongTimer = window.setTimeout(this.reconnect, PONG_TIMEOUT_MS);
	}

	private checkConnection = () => {
		if (document.visibilityState === 'hidden') return;
		if (this.socket) this.ping();
		else this.connect();
	}

	emit = <E extends keyof ClientToServerEvents>(event: E, ...args: Parameters<ClientToServerEvents[E]>) => {
		if (this.bot.handle(event, args)) {
			if (event !== 'startGameRequest') return;
			// player is not waiting for the real enemy anymore
			this.pendingRequest = undefined;
			if (this.isOpen()) this.send(['botGameStarted']);
			return;
		}
		const message = [event, ...args];
		if (event !== 'shot') this.pendingRequest = message;
		if (this.isOpen()) this.send(message);
		else if (event === 'shot') this.shotsQueue.push(message);
	}

	on = <E extends keyof ServerToClientEvents>(event: E, listener: ServerToClientEvents[E]) => {
		(this.listeners[event] = this.listeners[event] || new Set()).add(listener);
	}

	off = <E extends keyof ServerToClientEvents>(event: E, listener: ServerToClientEvents[E]) => {
		this.listeners[event]?.delete(listener);
	}

}

const socket = new Socket();

export default socket;
