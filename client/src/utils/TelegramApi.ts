import EventEmitter from "events";

// it's not defined if the script from telegram.org is not available
const Telegram = (window as any).Telegram;

declare interface TelegramApiClass {
    on(event: 'onBackButtonClicked', listener: () => void): this;
}

class TelegramApiClass extends EventEmitter {

	isTelegram = Boolean(typeof Telegram?.WebApp?.initDataUnsafe?.user === 'object');

	private onBackButtonClicked = () => {
		this.emit('onBackButtonClicked');
	}

	constructor() {
		super();
		Telegram?.WebApp?.onEvent?.('backButtonClicked', this.onBackButtonClicked)
	}

	expand = () => {
		try { Telegram?.WebApp?.expand() }
		catch (e) {}
	}

	setHeaderColor = (color: string) => {
		try { Telegram?.WebApp?.setHeaderColor(color) }
		catch (e) {}
	}

	requestWriteAccess = () => {
		try { Telegram?.WebApp?.requestWriteAccess?.() }
		catch (e) {}
	}

	enableClosingConfirmation = () => {
		try { Telegram?.WebApp?.enableClosingConfirmation() }
		catch (e) {}
	}

	showConfirm = (message: string) => new Promise<boolean>(resolve => {
		try { return Telegram?.WebApp?.showConfirm(message, resolve) }
		catch (e) {}
		resolve(confirm(message));
	})

	// opens the list of chats, so the player could choose where to send the link
	share = (url: string, text: string) => {
		const query = `url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
		try { Telegram?.WebApp?.openTelegramLink(`https://t.me/share/url?${query}`) }
		catch (e) {}
	}

	getStartParam = (): string => {
		const result = Telegram?.WebApp?.initDataUnsafe?.start_param;
		return (typeof result === 'string' ? result : '');
	}

	getFirstName = (): string => {
		const result = Telegram?.WebApp?.initDataUnsafe?.user?.first_name;
		return (typeof result === 'string' ? result : '');
	}

	getUserId = (): number => {
		const result = parseInt(Telegram?.WebApp?.initDataUnsafe?.user?.id, 10);
		return (Number.isInteger(result) && result > 0 ? result : 0);
	}

	// shown on the statistics page
	getProfile = () => {
		const id = this.getUserId();
		if (!id) return;
		const { first_name, last_name, username, photo_url } = Telegram.WebApp.initDataUnsafe.user;
		return { id, name: [first_name, last_name].filter(Boolean).join(' '), username, photoUrl: photo_url };
	}

	getUserLocale = (): string => {
		const result = Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
		return (typeof result === 'string' && result.trim() ? result : '').trim().toLowerCase();
	}

	showHideBackButton = (show: boolean) => {
		if (show) {
			Telegram?.WebApp?.BackButton?.show();
		} else {
			Telegram?.WebApp?.BackButton?.hide();
		}
	}
	
}

const TelegramApi = new TelegramApiClass();

export default TelegramApi;