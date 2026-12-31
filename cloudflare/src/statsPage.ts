export const STATS_MAX_GAMES = 500;

export type LogKind = 'visit' | 'search' | 'invite' | 'waitedThenBot' | 'bot' | 'random' | 'friend' | 'replay';

// how the player has opened the game: link to the game with a friend, or just the game; empty if not known
export type Origin = 'link' | 'direct' | '';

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
	// the latest ones first
	games: Array<{
		time: number;
		kind: LogKind;
		name1: string;
		username1: string;
		photoUrl1: string;
		country1: string;
		origin1: Origin;
		// empty if there was no enemy
		name2: string;
		username2: string;
		photoUrl2: string;
		country2: string;
		origin2: Origin;
	}>;
}

const getCountryName = (code: string): string => {
	// Cloudflare: XX - unknown, T1 - Tor
	if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return 'Неизвестно';
	return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) || code;
}

// names come from the players, never put them on the page as they are
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

const LOG_KINDS: Record<LogKind, string> = {
	visit: 'Только зашёл',
	search: 'Ждал соперника, не дождался',
	invite: 'Ждал друга, не дождался',
	waitedThenBot: 'Не дождался, играл с ботом',
	bot: 'Играл с ботом',
	random: 'Играл со случайным',
	friend: 'Играл с другом',
	replay: 'Реванш'
};

const ORIGINS: Record<Origin, string> = {
	link: '🔗 по ссылке друга',
	direct: 'просто открыл',
	'': ''
};

const getAction = ({ kind, origin1 }: Stats['games'][number]) => (
	// came not by the link, so pressed "invite a friend"
	kind === 'invite' && origin1 === 'direct' ? 'Позвал друга, тот не пришёл' : LOG_KINDS[kind]
);

const renderPlayer = ({ name, username, photoUrl, country, origin }: { name: string, username: string, photoUrl: string, country: string, origin: Origin }) => `<div class="player">
	<span class="photo">${escapeHtml([...(name || username || '?')][0])}${
		photoUrl ? `<img src="${escapeHtml(photoUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''
	}</span>
	<span><bdi>${escapeHtml(name || 'Без имени')}</bdi>${
		username ? `<br><a href="https://t.me/${escapeHtml(username)}" target="_blank" rel="noreferrer">@${escapeHtml(username)}</a>` : ''
	}${country !== 'XX' ? `<br><small>${getCountryName(country)}</small>` : ''}${origin ? `<br><small class="origin">${ORIGINS[origin]}</small>` : ''}</span>
</div>`;

const renderStatsPage = ({ online, total, days, countries, games }: Stats) => `<!DOCTYPE html>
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
		.player { display: flex; align-items: center; gap: 10px; text-align: left; } .player a { font-size: 14px; }
		.player bdi { display: inline-block; max-width: 220px; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; }
		.photo { position: relative; flex: none; width: 40px; height: 40px; line-height: 40px; border-radius: 50%; overflow: hidden; background: #8884; text-align: center; }
		.photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
		.games { max-height: 70vh; overflow-y: auto; } .games th, .games td { text-align: left; } small { opacity: .75; }
		.narrow { display: none; }
		@media (max-width: 500px) {
			.origin { display: inline-block; max-width: 84px; white-space: normal; line-height: 1.2; }
			.wide { display: none; } .narrow { display: block; max-width: 92px; white-space: normal; line-height: 1.2; }
			.games table { width: 100%; } .games th, .games td { padding-right: 8px; font-size: 14px; } .games td:last-child { padding-right: 0; }
			.games .player { gap: 6px; } .games .player bdi, .games .player a { display: inline-block; max-width: 84px; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; }
			.games .photo { width: 30px; height: 30px; line-height: 30px; }
		}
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
	${games.length ? `<h2>Последние партии и заходы</h2><div class="scroll games"><table>
		<tr><th>Когда</th><th>Игрок</th><th>Соперник</th><th class="wide">Что делал</th></tr>
		${games.map(g => `<tr><td><time datetime="${new Date(g.time).toISOString()}">${new Date(g.time).toISOString().slice(0, 16).replace('T', ' ')}</time><small class="narrow">${getAction(g)}</small></td><td>${
			renderPlayer({ name: g.name1, username: g.username1, photoUrl: g.photoUrl1, country: g.country1, origin: g.origin1 })
		}</td><td>${
			g.name2 ? renderPlayer({ name: g.name2, username: g.username2, photoUrl: g.photoUrl2, country: g.country2, origin: g.origin2 }) :
			['bot', 'waitedThenBot'].includes(g.kind) ? '<div class="player"><span class="photo">🤖</span><span>Бот</span></div>' : '—'
		}</td><td class="wide">${getAction(g)}</td></tr>`).join('')}
	</table></div>` : ''}
	${countries.length ? `<h2>Страны за 30 дней</h2><table>
		${countries.map(c => `<tr><td>${getCountryName(c.country)}</td><td>${c.players}</td></tr>`).join('')}
	</table>` : ''}
	<p>В списке до ${STATS_MAX_GAMES} последних записей, время местное. Если человек ещё в игре, запись может поменяться. «По ссылке друга» — открыл ссылку на игру с другом, в том числе созданную ботом; её мог открыть и сам отправитель. Ник без @ и фото может быть случайным: так игра называет тех, кто зашёл через браузер.</p>
	<p>Дни считаются по UTC. Игрок — это один браузер или одно приложение Telegram, а не человек. Страна определяется по IP, поэтому с VPN она будет другой.</p>
	<script>
		for (const time of document.querySelectorAll('time')) {
			time.textContent = new Date(time.dateTime).toLocaleString('ru', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
		}
	</script>
</body>
</html>`;

export default renderStatsPage;
