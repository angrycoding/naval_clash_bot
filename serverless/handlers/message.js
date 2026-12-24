// handlers/message.js
import { api } from 'sdk';

function getLang(from) {
	const code = (from?.language_code || '').trim().toLowerCase();
	if (code === 'ru') return 'ru';
	if (code === 'uk') return 'uk';
	return 'en';
}

export default async function (message) {
	const userId = message?.from?.id;
	if (!userId) return;

	const lang = getLang(message.from);

	const text = lang === 'ru' ? 'Привет, с кем ты хочешь поиграть?'
		: lang === 'uk' ? 'Привіт, з ким ти хочеш зіграти?'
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