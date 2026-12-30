// handlers/message.js
import { api } from 'sdk';

function getLang(from) {
	const code = (from?.language_code || '').trim().toLowerCase().split('-')[0];
	return ['ru', 'uk', 'de', 'fi', 'nl'].includes(code) ? code : 'en';
}

export default async function (message) {
	const userId = message?.from?.id;
	if (!userId) return;

	const lang = getLang(message.from);

	const text = lang === 'ru' ? 'Привет, с кем ты хочешь поиграть?'
		: lang === 'uk' ? 'Привіт, з ким ти хочеш зіграти?'
		: lang === 'de' ? 'Hallo, mit wem möchtest du spielen?'
		: lang === 'fi' ? 'Hei, kenen kanssa haluat pelata?'
		: lang === 'nl' ? 'Hoi, met wie wil je spelen?'
		: 'Hi, who do you want to play with this time?';

	const reply_markup = lang === 'ru' ? {
		inline_keyboard: [
			[{ text: 'С другом', callback_data: 'create_game' }],
			[{ text: 'Со случайным противником', callback_data: 'send_link' }],
		],
	} : lang === 'uk' ? {
		inline_keyboard: [
			[{ text: 'З другом', callback_data: 'create_game' }],
			[{ text: 'З випадковим супротивником', callback_data: 'send_link' }],
		],
	} : lang === 'de' ? {
		inline_keyboard: [
			[{ text: 'Mit einem Freund', callback_data: 'create_game' }],
			[{ text: 'Mit einem zufälligen Gegner', callback_data: 'send_link' }],
		],
	} : lang === 'fi' ? {
		inline_keyboard: [
			[{ text: 'Kaverin kanssa', callback_data: 'create_game' }],
			[{ text: 'Satunnaisen vastustajan kanssa', callback_data: 'send_link' }],
		],
	} : lang === 'nl' ? {
		inline_keyboard: [
			[{ text: 'Met een vriend', callback_data: 'create_game' }],
			[{ text: 'Met een willekeurige tegenstander', callback_data: 'send_link' }],
		],
	} : {
		inline_keyboard: [
			[{ text: 'With one of my friends', callback_data: 'create_game' }],
			[{ text: 'With anyone whoever wants to join', callback_data: 'send_link' }],
		],
	};

	await api.sendMessage({
		chat_id: userId,
		text,
		parse_mode: 'HTML',
		disable_notification: true,
		reply_markup,
	});
}