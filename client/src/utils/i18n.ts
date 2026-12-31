import userLocale from "./userLocale";


// order of the translations in every message, first one is used for all other languages
const LOCALES = ['en', 'ru', 'uk', 'de', 'fi', 'nl'];

export const Messages = {

	SITE_TITLE: ['Naval Clash', 'Морской бой', 'Морський бій', 'Schiffe versenken', 'Laivanupotus', 'Zeeslag'],

	ONE_HOUR: ['hour', 'час', 'година', 'Stunde', 'tunti', 'uur'],
	TWO_HOURS: ['hours', 'часа', 'години', 'Stunden', 'tuntia', 'uur'],
	FIVE_HOURS: ['hours', 'часов', 'годин', 'Stunden', 'tuntia', 'uur'],
	ONE_MINUTE: ['minute', 'минуту', 'хвилина', 'Minute', 'minuutti', 'minuut'],
	TWO_MINUTES: ['minutes', 'минуты', 'хвилини', 'Minuten', 'minuuttia', 'minuten'],
	FIVE_MINUTES: ['minutes', 'минут', 'хвилин', 'Minuten', 'minuuttia', 'minuten'],
	ONE_SECOND: ['second', 'секунду', 'секунда', 'Sekunde', 'sekunti', 'seconde'],
	TWO_SECONDS: ['seconds', 'секунды', 'секунди', 'Sekunden', 'sekuntia', 'seconden'],
	FIVE_SECONDS: ['seconds', 'секунд', 'секунд', 'Sekunden', 'sekuntia', 'seconden'],

	CHANGE_LAYOUT: ['Change layout', 'поменять расположение', 'змінити розташування', 'Neu aufstellen', 'Vaihda sijoittelua', 'Andere opstelling'],
	READY_TO_PLAY: ['I am Ready to play', 'Я готов к игре', 'Я готов до гри', 'Ich bin bereit', 'Olen valmis', 'Ik ben klaar'],
	PLAY_WITH_BOT: ['Play with the bot', 'Играть с ботом', 'Грати з ботом', 'Gegen den Bot spielen', 'Pelaa bottia vastaan', 'Speel tegen de bot'],
	BOT_NAME: ['Bot Boatswain', 'Бот Боцман', 'Бот Боцман', 'Bot Bootsmann', 'Botti Pursimies', 'Bot Bootsman'],
	WITH_RANDOM_ENEMY: ['Play with whoever wants to join', 'Игра со случайным противником', 'Гра з випадковим супротивником', 'Spiel gegen einen zufälligen Gegner', 'Peli satunnaista vastustajaa vastaan', 'Spel tegen een willekeurige speler'],
	GAME_WITH: ['Enemy', 'Противник', 'Супротивник', 'Gegner', 'Vastustaja', 'Tegenstander'],
	YOUR_TURN: ['Your turn', 'Ваш ход', 'Ваш хід', 'Du bist dran', 'Sinun vuorosi', 'Jouw beurt'],
	ENEMY_TURN: ['Enemy\'s turn', 'Ход противника', 'Хід супротивника', 'Gegner ist dran', 'Vastustajan vuoro', 'Beurt van tegenstander'],
	WAITING_FOR: ['waiting', 'ждём', 'очікуємо', 'noch', 'odotetaan', 'nog'],
	WAITING_ENEMY: ['Waiting for opponent', 'Ждем противника', 'Чекаємо суперника', 'Warte auf Gegner', 'Odotetaan pelaajaa', 'Wachten op speler'],

	WAITING_FRIEND: ['Waiting for a friend', 'Ждем друга', 'Очікуємо на друга', 'Warte auf Freund', 'Odotetaan kaveria', 'Wachten op je vriend'],
	INVITE_FRIEND: ['Invite a friend', 'Позвать друга', 'Покликати друга', 'Freund einladen', 'Kutsu kaveri', 'Vriend uitnodigen'],
	INVITE_AGAIN: ['Send the link again', 'Отправить ещё раз', 'Надіслати ще раз', 'Link erneut senden', 'Lähetä linkki uudelleen', 'Link opnieuw sturen'],
	RANDOM_ENEMY: ['Random opponent', 'Случайный противник', 'Випадковий супротивник', 'Zufälliger Gegner', 'Satunnainen vastustaja', 'Willekeurige speler'],
	LINK_COPIED: ['Link is copied', 'Ссылка скопирована', 'Посилання скопійовано', 'Link ist kopiert', 'Linkki on kopioitu', 'Link is gekopieerd'],
	INVITE_TEXT: ['Let\'s play Battleship!', 'Сыграем в морской бой?', 'Зіграємо в морський бій?', 'Spielen wir Schiffe versenken?', 'Pelataanko laivanupotusta?', 'Zullen we zeeslag spelen?'],

	YOU_WIN: ['You win!', 'Вы выиграли!', 'Ви перемогли!', 'Du hast gewonnen!', 'Voitit!', 'Je hebt gewonnen!'],
	YOU_LOSE: ['You lose!', 'Вы проиграли!', 'Ви програли!', 'Du hast verloren!', 'Hävisit!', 'Je hebt verloren!'],
	PLAY_MORE_WITH: ['play again with', 'хотите поиграть еще с', 'бажаєте пограти ще з', 'noch eine Runde gegen', 'pelataanko uudelleen, vastustajana', 'nog een keer tegen'],
	PLAY_ONE_MORE_TIME: ['play one more time', 'давай ещё раз', 'давай зіграємо ще', 'noch eine Runde', 'pelataan uudelleen', 'nog een keer'],


	SLOW_ACTION_YOU: [
		'because you were too slow making your next shot',
		'потому что слишком долго решали куда выстрелить',
		'тому що ти занадто повільно робив наступний постріл',
		'weil du für deinen nächsten Schuss zu lange gebraucht hast',
		'koska seuraava laukauksesi kesti liian kauan',
		'omdat je te lang wachtte met je volgende schot'
	],

	SLOW_ACTION_ENEMY: [
		'because the enemy disappeared somewhere, or was too slow making his next shot',
		'потому что противник куда то подевался, либо слишком долго решал куда выстрелить',
		'тому що супротивник кудись зник чи занадто повільно робив наступний постріл',
		'weil der Gegner verschwunden ist oder für seinen nächsten Schuss zu lange gebraucht hat',
		'koska vastustaja katosi tai hänen seuraava laukauksensa kesti liian kauan',
		'omdat de tegenstander verdwenen is of te lang wachtte met het volgende schot'
	],

	GAME_OVER_TITLE: ['Game over', 'Игра окончена', 'Гра скінчена', 'Spiel vorbei', 'Peli päättyi', 'Spel afgelopen'],
	
	ENEMY_GONE: [
		'because the enemy disappeared somewhere, or didn\'t want to play again',
		'потому что противник куда то подевался, либо не пожелал играть ещё раз',
		'тому що супротивник кудись зник чи не забажав грати ще раз',
		'weil der Gegner verschwunden ist oder nicht noch einmal spielen wollte',
		'koska vastustaja katosi tai ei halunnut pelata uudelleen',
		'omdat de tegenstander verdwenen is of niet nog een keer wilde spelen'
	],

	SLOW_PLACING_SHIPS: [
		'because you were too slow placing your ships',
		'потому что вы слишком долго расставляли корабли',
		'тому що ви занадто повільно розташовували кораблі',
		'weil du deine Schiffe zu langsam aufgestellt hast',
		'koska laivojesi sijoittelu kesti liian kauan',
		'omdat je te lang deed over het opstellen van je schepen'
	],

	PLAY_AGAIN: ['Play again', 'Играть ещё', 'Грати ще', 'Noch einmal spielen', 'Pelaa uudelleen', 'Opnieuw spelen'],

	LOADING: ['Waiting for user to join the game', 'Ждем подключения пользователя', 'Очікуємо підключення користувача', 'Warten, bis der Mitspieler dem Spiel beitritt', 'Odotetaan pelaajan liittymistä peliin', 'Wachten tot de andere speler meedoet'],



}

const i18n = (id: keyof typeof Messages): string => {
	return Messages[id][Math.max(LOCALES.indexOf(userLocale), 0)].trim();
}

export default i18n;