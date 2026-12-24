// handlers/callback_query.js
import { api } from 'sdk';

function getLang(from) {
	const code = (from?.language_code || '').trim().toLowerCase();
	if (code === 'ru') return 'ru';
	if (code === 'uk') return 'uk';
	return 'en';
}

function randomUUID() {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
}


function btoa(str) {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
	let result = '';

	let i = 0;

	while (i < str.length) {
		const c1 = str.charCodeAt(i++);
		const c2 = i < str.length ? str.charCodeAt(i++) : NaN;
		const c3 = i < str.length ? str.charCodeAt(i++) : NaN;

		result += chars[c1 >> 2];
		result += chars[((c1 & 3) << 4) | (c2 >> 4)];

		result += Number.isNaN(c2)
			? '='
			: chars[((c2 & 15) << 2) | (c3 >> 6)];

		result += Number.isNaN(c3)
			? '='
			: chars[c3 & 63];
	}

	return result;
}

const BOT_PLAY_URL = 'https://t.me/naval_clash_bot/play';

export default async function (callbackQuery) {

	const userId = callbackQuery?.from?.id;
	if (!userId) return;

	await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });

	const lang = getLang(callbackQuery.from);
	const data = callbackQuery.data;

	if (data === 'create_game') {
		const link = `${BOT_PLAY_URL}?startapp=${btoa(randomUUID())}`;

		const text = lang === 'ru'
			? `Хорошо, вот ссылка для игры с другом, <b>отправь</b> ее тому с кем ты хочешь сыграть.\nЗатем <b>нажми</b> на нее и жди пока друг присоединится к твоей игре\n${link}`
			: lang === 'uk'
			? `Добре, ось посилання для гри з другом, <b>відправь</b> її тому, з ким бажаєш зіграти.\nПотім <b>натисни</b> на неї та очікуй доки друг доєднається до твоєї гри\n${link}`
			: `Okay, here is the link to play with the friend, <b>send it</b> to one of your friends.\nThen <b>click</b> on it and wait until your friend will join the game\n${link}`;

		await api.sendMessage({
			chat_id: userId,
			text,
			parse_mode: 'HTML',
			disable_notification: true,
		});
		return;
	}

	if (data === 'send_link') {
		const text = lang === 'ru'
			? `Хорошо, вот ссылка для игры со <b>случайным</b> противником, просто <b>нажми</b> и <b>жди</b>\nпока кто-нибудь присоединится к твоей игре\n${BOT_PLAY_URL}`
			: lang === 'uk'
			? `Добре, ось посилання для гри з <b>випадковим</b> супротивником, просто <b>натисни</b> та <b>очікуй</b>\nдоки хто-небудь доєднається до твоєї гри\n${BOT_PLAY_URL}`
			: `Okay, here is the link to play with <b>whoever</b> wants to join, just <b>click</b> on it\nand <b>wait</b> until somebody will join your game\n${BOT_PLAY_URL}`;

		await api.sendMessage({
			chat_id: userId,
			text,
			parse_mode: 'HTML',
			disable_notification: true,
		});
		return;
	}
}