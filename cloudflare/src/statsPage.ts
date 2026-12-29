export interface Stats {
	online: number;
	total: { players: number, games: number, botGames: number };
	days: Array<{
		day: string;
		players: number;
		newPlayers: number;
		// pressed "ready to play" with the random enemy, but didn't play that day
		notMatched: number;
		randomGames: number;
		friendGames: number;
		replays: number;
		botGames: number;
		maxOnline: number;
	}>;
	countries: Array<{ country: string, players: number }>;
}

const getCountryName = (code: string): string => {
	// Cloudflare: XX - unknown, T1 - Tor
	if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return 'Неизвестно';
	return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) || code;
}

const renderStatsPage = ({ online, total, days, countries }: Stats) => `<!DOCTYPE html>
<html lang="ru">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<meta name="robots" content="noindex" />
	<title>Морской бой: статистика</title>
	<style>
		:root { color-scheme: light dark; }
		body { font: 16px/1.4 system-ui, sans-serif; max-width: 860px; margin: 0 auto; padding: 16px; }
		h1 { font-size: 22px; } h2 { font-size: 18px; margin-top: 28px; }
		.totals { display: flex; gap: 28px; flex-wrap: wrap; } .totals b { display: block; font-size: 28px; }
		.scroll { overflow-x: auto; }
		table { border-collapse: collapse; font-variant-numeric: tabular-nums; }
		th, td { padding: 6px 12px 6px 0; text-align: right; border-bottom: 1px solid #8884; white-space: nowrap; }
		th { font-size: 13px; vertical-align: bottom; } th:first-child, td:first-child { text-align: left; }
		p { font-size: 14px; opacity: .75; }
	</style>
</head>
<body>
	<h1>Морской бой: статистика</h1>
	<div class="totals">
		<div><b>${online}</b>сейчас онлайн</div>
		<div><b>${total.players}</b>игроков всего</div>
		<div><b>${total.games}</b>партий между людьми</div>
		<div><b>${total.botGames}</b>партий с ботом</div>
	</div>
	<h2>Последние 30 дней</h2>
	${days.length ? `<div class="scroll"><table>
		<tr><th>День</th><th>Игроки</th><th>Новые</th><th>Партии<br>со случайным</th><th>Партии<br>с другом</th><th>Реванши</th><th>Партии<br>с ботом</th><th>Не нашли<br>соперника</th><th>Максимум<br>онлайн</th></tr>
		${days.map(d => `<tr><td>${d.day}</td><td>${d.players}</td><td>${d.newPlayers}</td><td>${d.randomGames}</td><td>${d.friendGames}</td><td>${d.replays}</td><td>${d.botGames}</td><td>${d.notMatched}</td><td>${d.maxOnline}</td></tr>`).join('')}
	</table></div>` : '<p>Пока никто не заходил.</p>'}
	${countries.length ? `<h2>Страны за 30 дней</h2><table>
		${countries.map(c => `<tr><td>${getCountryName(c.country)}</td><td>${c.players}</td></tr>`).join('')}
	</table>` : ''}
	<p>Дни считаются по UTC. Игрок — это один браузер или одно приложение Telegram, а не человек. Страна определяется по IP, поэтому с VPN она будет другой.</p>
</body>
</html>`;

export default renderStatsPage;
