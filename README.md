# Naval Clash Game - Telegram Mini App

🎉🎉🎉 [**1st PLACE – $1,500**](https://t.me/contest/342) 🎉🎉🎉

![Новый проект (7)](https://github.com/angrycoding/naval_clash_bot/assets/895042/ae7f987a-13fd-4fd2-be2c-2cc2dedb27cf)


Naval Clash a beloved childhood game for everyone.

Play now here: https://t.me/naval_clash_bot/play

Author: https://www.linkedin.com/in/ruslanmatveev/

![output](https://github.com/angrycoding/naval_clash_bot/assets/895042/09038a85-48cc-4c53-b3e8-a64f45f0191c)


Just in case if you have no idea what it is, then [here is some description](https://www.thesprucecrafts.com/the-basic-rules-of-battleship-411069)


## Project structure, running, building

Everything is written in TypeScript, except of the bot replies, and separated into following folders:

- **client** - the game itself
- **cloudflare** - game server
- **shared** - code and settings that are used by both of them
- **serverless** - handlers that reply to the messages sent to the bot
- **tests** - tests of the whole game in the emulated Telegram

Before starting developing, make sure that you check out the repo first:

```
git clone git@github.com:angrycoding/naval_clash_bot.git
```

### Starting the client

```
cd client
yarn
yarn start
```

Client side will start on port 3000, so now you should be able to open it in your web-browser (http://localhost:3000/)


### Building the client

In order to produce client's production build just run:

```
cd client
yarn
yarn build
```

Now just go to **client/dist** folder and see all build artefacts.


### Running the server

Game server is a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with a single [Durable Object](https://developers.cloudflare.com/durable-objects/), see **cloudflare** folder. The same worker serves client's production build. You need Node.js 22+ and [wrangler](https://developers.cloudflare.com/workers/wrangler/):

```
cd client && yarn && yarn build
cd ../cloudflare
wrangler dev
```

Now open http://localhost:3495/ in two tabs. If you run client using **yarn start**, it connects to the same port. While **wrangler dev** is running, you can check the protocol with **node test/e2e.mjs** (it also needs **--var STATS_PASSWORD:local-test** option of **wrangler dev**), and **wrangler types** generates types for the editor. To publish everything run **wrangler deploy**, then give the resulting url to the [BotFather](https://t.me/BotFather).

### Running the tests

Two players play against each other in [Telegram Mini App emulator](https://github.com/angrycoding/telegram-mini-app-emulator): join by the link, fall asleep while waiting for the enemy, lose the connection in the middle of the game. Tests use client's production build and start **wrangler dev** by themselves:

```
cd client && yarn && yarn build
cd ../tests
npm install
npx playwright install chromium
npm test
```

### Statistics

Number of players and games per day, the log of games and visits (who played with whom, who left without playing; name, username and photo if the player came from Telegram) are available on **/api/stats** page. It's protected with the password (user name could be anything), that you have to set once from the **cloudflare** folder, until then the page is turned off:

```
wrangler secret put STATS_PASSWORD
```


## Setup from Telegram side

Here is what you have to do in order to recreate something similar:

1. Contact [BotFather bot](https://t.me/BotFather) and ask him to create new bot.
2. After that, open bot's menu and choose **/newapp**
3. You'll be asked to choose the bot that you wan't to bind this new app with. Choose the one that you've just created on step 1.
4. After few more questions, you'll be asked to give app url, that's most important point. Give it a url where you host your app.
5. At the end you'll get a link that looks like [https://t.me/naval_clash_bot/play](https://t.me/naval_clash_bot/play) where **naval_clash_bot** is the name of your bot, and **app** is the name of your app.


## Client overview

From the client side perspective of view it's just [TypeScript](https://www.typescriptlang.org/) + [React](https://react.dev/) + [WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket).
Project is based on standard [Create React App template](https://create-react-app.dev/docs/adding-typescript/) in it's TypeScript variation. In order to customize
standard Create React App setup without ["ejecting" it](https://create-react-app.dev/docs/available-scripts/) I use [react-app-rewired](https://github.com/timarney/react-app-rewired) and
[customize cra](https://github.com/arackaf/customize-cra). This allows me to hack into webpack configuration without loosing ability to update create react app template in the future (see
custom configuration [here](https://github.com/angrycoding/naval_clash_bot/blob/main/client/config-overrides.js)).
From the CSS perspective of view, project uses [Sass modules](https://sass-lang.com/documentation/modules/). So no rocket science here, just couple of well-known libraries along with React.

In order to make use **Telegram Mini App** platform features ([see full documentation here](https://core.telegram.org/bots/webapps)) there are few wrappers made (you can find them [here](https://github.com/angrycoding/naval_clash_bot/blob/main/client/src/utils/TelegramApi.ts)).


### Responsive design

One interesting thing that I'd like to mention here is **page responsiveness**. So we've got **Telegram Mini Apps platform** and by using it you can expect that your app will run on any device with basically any resolution. Usual solution here is to use so called "breakpoints". Here I decided to take a bit different approach: [CSS Container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_container_queries). In simple words it introduces new CSS units:

- cqw: 1% of a query container's width
- cqh: 1% of a query container's height
- cqi: 1% of a query container's inline size
- cqb: 1% of a query container's block size
- cqmin: The smaller value of either cqi or cqb
- cqmax: The larger value of either cqi or cqb

And you can apply this units to anything, like element size, font size, border size and so on. So instead of changing page look discretely using traditional breakpoints, I use this new CSS units so interfaces kind of scales and adjusts to any resolution. Check this out:

https://github.com/angrycoding/naval_clash_bot/assets/895042/3408e8d6-e35c-4f43-9181-2a67808e57c0

[And here is the YouTube link](https://youtu.be/jMPWXFHTvCI) in case if above's doesn't open for you.


## Server overview

Server side is a single [Durable Object](https://developers.cloudflare.com/durable-objects/) that knows about all connected players: it finds them an enemy and passes shots from one to another, there are no accounts and no database. While nobody plays it goes to sleep, but [WebSocket connections stay open](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). Before starting the game with the random enemy it checks that both players are still online.


## Some suggestions on how Telegram Mini App platform could be improved

Here is the list of suggestions that I'd like to share with **Telegram team** in order to improve the platform (IMHO of course):

- Missing [Navigation.share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share). This thing could possibly let front-end developers to share some content from within the Mini App without having to close the window.
- Using [manifest.json](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json), there is already a thing called PWA (stands for Progressive Web Apps) and it uses manifest.json in order to adjust it's [settings](https://developer.mozilla.org/en-US/docs/Web/Manifest). This could potentially reduce the gap between building Telegram platform apps and PWA.
- Besides that in manifest.json you can set preferred screen orientation (which is most of the time should be set to portrait IMHO), there is also one more [missing api](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock)
- Not sure why (maybe it was made on purpose) but [requestFullscreen](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen)
that allows developer to lock screen orientation in either portrait or landscape mode. It's important because for some of the applications it doesn't really make any sense to run in landscape for instance (cause it's just becomes too small).
- There are no methods in Telegram Mini App API that could give developers more freedom on adjusting the applications's window. For example: hide title bar, ajust title bar (what if I'd like to provide localized title?).
- Very strange? support on linux. Window has fixed size no matter what I do, but maybe it's just a problem with my OS.
- Ability to create app without binding it to bot. I believe that for some of the apps this link can be useful but on the other hand, for some it's just useless. It's like you can create WebApp using BotFather, but why do you have to connect it to bot in case if your app doesn't have any functionality that could potentially be dedicated to the bot.
- Ability to somehow disable this "minifying" / drawer thing, that allows your app to be shown on this small window. For some of the apps this can be useful while for the others it looks like this:

![Новый проект (3)](https://github.com/angrycoding/naval_clash_bot/assets/895042/65f4aa49-b88b-49d8-b11e-e4d3064f2961)

But if you think that's already too small, then you're wrong, because it can get even smaller in case if you open your Mini App from bot's interface menu (cause then input bar will be added at bottom which is also takes additional space).


## Support the project

If you like the game, a star helps other people find it. You can also [sponsor me on GitHub](https://github.com/sponsors/angrycoding) ❤️ or donate in crypto:

| Coin     | Network           | Address                                            |
| -------- | ----------------- | -------------------------------------------------- |
| **BTC**  | Bitcoin           | `bc1q9yqu9c3txnsc7jm485lpyn5a4fmjwz7p4ay8s8`       |
| **ETH**  | Ethereum          | `0xdaA3D5D388A0E92FfaA76B72597F33e9D38E5783`       |
| **USDT** | Ethereum (ERC-20) | `0xdaA3D5D388A0E92FfaA76B72597F33e9D38E5783`       |
| **USDT** | TON               | `UQDQR5ZmeVGIUFZB0KB3BXJMso9G4ffAJt0zylQegt4F-cC1` |

> ⚠️ Send each coin **only on the network listed**, or the funds may be lost. Please don't send NFTs.
