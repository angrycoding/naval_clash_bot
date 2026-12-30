// handlers/callback_query.js
import { api } from 'sdk';

function getLang(from) {
	const code = (from?.language_code || '').trim().toLowerCase().split('-')[0];
	return ['ru', 'uk', 'de', 'fi', 'nl'].includes(code) ? code : 'en';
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
			: lang === 'de'
			? `Okay, hier ist der Link für ein Spiel mit einem Freund. <b>Schick ihn</b> der Person, mit der du spielen möchtest.\nDann <b>tippe</b> selbst darauf und warte, bis dein Freund dem Spiel beitritt\n${link}`
			: lang === 'fi'
			? `Selvä, tässä on linkki peliin kaverin kanssa. <b>Lähetä se</b> kaverille, jonka kanssa haluat pelata.\n<b>Napauta</b> sitten itse linkkiä ja odota, että kaverisi liittyy peliin\n${link}`
			: lang === 'nl'
			? `Oké, hier is de link om met een vriend te spelen. <b>Stuur hem</b> naar degene met wie je wilt spelen.\n<b>Tik</b> er daarna zelf op en wacht tot je vriend meedoet\n${link}`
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
			: lang === 'de'
			? `Okay, hier ist der Link für ein Spiel gegen einen <b>zufälligen</b> Gegner. Einfach <b>antippen</b>\nund <b>warten</b>, bis jemand deinem Spiel beitritt\n${BOT_PLAY_URL}`
			: lang === 'fi'
			? `Selvä, tässä on linkki peliin <b>satunnaista</b> vastustajaa vastaan. <b>Napauta</b> sitä\nja <b>odota</b>, että joku liittyy peliisi\n${BOT_PLAY_URL}`
			: lang === 'nl'
			? `Oké, hier is de link om tegen een <b>willekeurige</b> tegenstander te spelen. <b>Tik</b> erop\nen <b>wacht</b> tot iemand meedoet\n${BOT_PLAY_URL}`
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