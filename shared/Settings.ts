const Settings = {

	// various frontend settings
	siteTitle: "Naval Clash",
	telegramPlayUrl: "https://t.me/naval_clash_bot/play",
	theme_color: "#517DA2",
	CACHE_NAME: "naval_clash_bot",

	// WebSocket settings (port is used only for the local development)
	webSocketPort: 3495,
	webSocketPath: "/api/",

	// how long to wait for the next shot
	waitForShotS: 30,

	// when to start counting about shot timeout
	waitForShotShowS: 5,

	// how long to wait for replay
	waitForReplayS: 20,

	// how long to wait on place ship screen when playing with the stranger
	waitForPlayS: 45,

	// how long to wait on place ship screen when playing with the friend
	waitForPlayP2PS: 60,

	// various backend settings

	randomNamesUa: [
		"Володимир",
		"Михайло",
		"Дмитро",
		"Павло",
		"Олексій",
		"Руслан",
		"Іван"
	],

	randomRanksUa: [
		"Моряк",
		"Юнга",
		"Шкіпер",
		"Капітан",
		"Боцман",
		"Штурман"
	],

	randomNamesEn: [
		"Vladimir",
		"Mikhail",
		"Dmitriy",
		"Pavel",
		"Alexey",
		"Ruslan",
		"Ivan"
	],

	randomNamesRu: [
		"Владимир",
		"Михаил",
		"Дмитрий",
		"Павел",
		"Алексей",
		"Руслан",
		"Иван"
	],

	randomRanksEn: [
		"Sailor",
		"Shipboy",
		"Skipper",
		"Captain",
		"Boatswain",
		"Navigator"
	],

	randomRanksRu: [
		"Моряк",
		"Юнга",
		"Шкипер",
		"Капитан",
		"Боцман",
		"Штурман"
	],

	randomRanksDe: [
		"Matrose",
		"Schiffsjunge",
		"Skipper",
		"Kapitän",
		"Bootsmann",
		"Steuermann"
	],

	randomRanksFi: [
		"Merimies",
		"Laivapoika",
		"Kippari",
		"Kapteeni",
		"Pursimies",
		"Perämies"
	],

	randomRanksNl: [
		"Matroos",
		"Scheepsjongen",
		"Schipper",
		"Kapitein",
		"Bootsman",
		"Stuurman"
	],

}

export default Settings;