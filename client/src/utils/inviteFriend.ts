import Settings from '../../../shared/Settings';
import TelegramApi from './TelegramApi';
import i18n from './i18n';

const createUUID = (): string => {
	if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
	const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
	return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

// same format as in the links created by the bot, see inviteId.ts
export const createInviteId = createUUID;

// returns true if the link was copied, so the player has to send it by himself
export const sendInvite = async(inviteId: string): Promise<boolean> => {

	const text = i18n('INVITE_TEXT');

	if (TelegramApi.isTelegram) {
		TelegramApi.share(`${Settings.telegramPlayUrl}?startapp=${window.btoa(inviteId)}`, text);
		return false;
	}

	const url = `${window.location.origin}/?inviteid=${encodeURIComponent(window.btoa(inviteId))}`;

	if (typeof navigator.share === 'function') try {
		await navigator.share({ text, url });
		return false;
	} catch (e) {
		// player closed the dialog
		if ((e as Error)?.name === 'AbortError') return false;
	}

	try {
		await navigator.clipboard.writeText(url);
		return true;
	} catch (e) {}

	window.prompt(text, url);
	return false;

}
