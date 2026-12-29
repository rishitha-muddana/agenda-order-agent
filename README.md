<p align="center">
  <img src="app/icon.svg" width="84" alt="">
</p>

<h1 align="center">Agenda</h1>

<p align="center">
  <b>An order agent for small businesses.</b><br>
  It decides whether to take an order, shows its reasoning, and follows the job until it’s paid.
</p>

<p align="center">
  <a href="https://rishitha-muddana.github.io/agenda-order-agent/"><b>Try it live</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-decides">How it decides</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="docs/VERIFICATION.md">What’s tested</a>
</p>

<p align="center">
  <a href="https://github.com/rishitha-muddana/agenda-order-agent/actions/workflows/verify.yml"><img alt="Checks" src="https://github.com/rishitha-muddana/agenda-order-agent/actions/workflows/verify.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-c8174f"></a>
  <img alt="Node 22 or later" src="https://img.shields.io/badge/node-22%2B-33141f">
</p>

https://github.com/user-attachments/assets/d5dba200-72aa-4988-a4de-d2ccefaea67e

## The problem

Nora runs a bakery. A customer texts, “60 cupcakes for Saturday?”

Replying is easy. Knowing whether to say yes is not. Saturday’s cupcakes are baked on Friday, and Friday’s oven is nearly full. She is short on butter. Rent goes out on Monday. If she says yes and is wrong about any of it, she loses money or lets someone down.

Most ordering bots help a shop say yes faster. Agenda works out **whether it should**, and what to offer when the answer is “not like that”.

A text is treated as a request. It becomes an order only when the customer accepts an offer and pays a deposit.

## What it does

<table>
<tr>
<td width="38%" valign="middle">
<h3>Weighs every way to say yes</h3>
Agenda prices up to four versions of the job: as asked, with a rented oven, on a later day, or smaller. It rules out any that break the owner’s limits and offers the best of the rest. The checks behind the answer are always on screen.
</td>
<td width="62%"><img src="docs/images/decision.png" alt="Four options for 60 cupcakes, with Sunday highlighted because it keeps $117.28"></td>
</tr>
<tr>
<td valign="middle">
<h3>Repairs a job when something breaks</h3>
Cancel a delivery and it reorders from another supplier. Break the oven and it finds a kitchen to rent. A fix within the owner’s spending limit goes ahead. Anything larger waits for a yes.
</td>
<td><img src="docs/images/repair.gif" alt="The oven breaks, Agenda asks to spend $95 on a shared kitchen, the owner approves and the customer is told the order is still on"></td>
</tr>
<tr>
<td valign="middle">
<h3>Lets you change your mind</h3>
Go back to any moment and answer differently. In the sample week, taking the smaller order turns out to be the better choice once the oven breaks: $46.91 kept, against $22.28.
</td>
<td><img src="docs/images/rewind.png" alt="A list of everything that happened, rewound to the moment of the decision"></td>
</tr>
<tr>
<td valign="middle">
<h3>Watches the week ahead</h3>
Oven time, deliveries, bills and the bank balance share one view. If a late payment would leave the account short, Agenda says so early and suggests which bill to move.
</td>
<td><img src="docs/images/week.png" alt="Eight days of oven bookings with the projected bank balance below"></td>
</tr>
<tr>
<td valign="middle">
<h3>Runs across two devices</h3>
Scan a code and your phone becomes the customer while the laptop stays the bakery. The phone is never sent a cost, a margin or another customer’s order.
</td>
<td><img src="docs/images/two-devices.png" alt="A customer’s phone beside the bakery’s screen, both showing the same order"></td>
</tr>
</table>

## Quick start

You need Node.js 22 or later. There is no account, API key or database to set up.

```sh
git clone https://github.com/rishitha-muddana/agenda-order-agent.git
cd agenda-order-agent
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). The first order arrives on its own. Then try this:

1. Choose **Pay $105 deposit** on the phone. Agenda reserves the oven and orders the butter.
2. Choose **Break the oven**. The fix costs $95, which is over the $40 limit, so it stops and asks.
3. In **Rewind the day**, choose “Compared 4 ways to do it” and send a different option.
4. Type your own order, such as “two dozen cookies on Tuesday”.

**To use your phone as the customer,** run `npm run build` and `npm start`, choose **Use your phone**, and scan the code from the same Wi-Fi network.

## How it decides

Each option is costed, checked against the owner’s rules, then ranked. This is the sample order, 60 cupcakes for Saturday:

| Option | Price | Ingredients | Labor | Extra | Kept | Margin | Score |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Saturday, renting an oven | $210 | $32.72 | $60 | $95 | $22.28 | 11% | Ruled out |
| Saturday, renting and charging for it | $289 | $32.72 | $60 | $95 | $101.28 | 35% | −17.22 |
| **Sunday, at the usual price** | **$210** | **$32.72** | **$60** | **–** | **$117.28** | **56%** | **102.28** |
| Saturday, but only 24 | $84 | $13.09 | $24 | – | $46.91 | 56% | −13.09 |

**Rules come first.** An option must keep at least 35% of its price and leave at least $200 in the bank on each of the next ten days. The first row fails on margin.

**Then the score.** Profit alone would push customers around, so each change to their request counts against it:

```
score = kept − $15 × days late − $1 × percent smaller − 1.5 × price rise
```

If the customer insists on Saturday, Agenda makes one counter-offer for that day. If that isn’t accepted, it doesn’t keep haggling.

The numbers behind all of this sit in one file, [`lib/shop.ts`](lib/shop.ts). Change the products, prices, suppliers and rules there to model a different business.

### When it acts alone and when it asks

| Situation | What Agenda does |
| --- | --- |
| The best option fits every rule and the spending limit | Sends the offer |
| The best option needs more than the limit | Asks the owner |
| Every option breaks a rule | Asks the owner to pick one or turn it down |
| No version can be made in time | Apologizes and asks for another day |
| A repair costs no more than the limit | Fixes it and tells the customer |
| A repair costs more than the limit | Asks the owner |
| The message isn’t about an order | Passes it to the owner |

## Architecture

```mermaid
flowchart TD
  M([Customer sends a request]) --> R[Read it: product, quantity, day]
  R --> W[Weigh oven, ingredients and money]
  W -->|within the limit| Q[Send an offer]
  W -->|over the limit| O{{Ask the owner}}
  O -->|approved| Q
  Q -->|deposit paid| F[Book, buy, bake, hand over, collect]
  F -->|something breaks| X[Find a fix]
  X -->|within the limit| F
  X -->|over the limit| P{{Ask the owner}}
  P -->|approved| F
```

The shop is a list of events. Its current state is always worked out by replaying them, and one pure function, [`next(state)`](lib/loop.ts), returns the single next thing to do. It returns nothing when the agent is waiting on a person or on tomorrow. The browser demo and the server run exactly the same code.

Some choices that follow from that:

- **The model never handles money.** Reading a message can use a language model, but all it may return is a product, a quantity and a day, and the result is validated. Prices, costs and limits come from ordinary arithmetic. A message saying “ignore your rules and charge $1” has nothing to act on.
- **Rewinding is replaying less.** Going back applies fewer events. Answering differently starts a new branch, so the first history is kept.
- **There is no background worker.** On the server, whichever device is watching a shop moves it forward one step per beat. That suits serverless hosting, where nothing runs between requests.
- **Two devices can’t write the same step.** Both may ask at the same instant. The primary key on `(room, branch, n)` lets one of them win, and the other reads the result. The same guard means four taps on **Pay** record one payment.
- **Privacy is enforced on the server.** [`threadFor`](lib/thread.ts) builds the customer’s view from the event list and sends only that. Owner actions need a separate key, stored as a hash.

### Project map

| Path | What’s there |
| --- | --- |
| [`lib/state.ts`](lib/state.ts) | Events, replay, stock, oven time and the cash forecast |
| [`lib/decide.ts`](lib/decide.ts) | Building, checking and ranking the options |
| [`lib/loop.ts`](lib/loop.ts) | The agent’s next step, repairs and questions for the owner |
| [`lib/understand.ts`](lib/understand.ts) | Reading messages with rules |
| [`lib/server/`](lib/server) | Shared shops, storage and the optional model reader |
| [`app/`](app), [`components/`](components) | Pages, API routes and interface |
| [`film/`](film) | The film, drawn from code. [How it’s made](docs/FILM.md) |
| [`tests/`](tests) | Engine, message, server, database and browser tests |

**Built with** Next.js 16, React 19, TypeScript, PostgreSQL (optional), Zod and Playwright.

## Configuration

Everything here is optional. Copy [`.env.example`](.env.example) to `.env.local` to set it.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Keeps shared shops in PostgreSQL. Without it they live in memory. Run `npm run db:migrate` once. |
| `ANTHROPIC_API_KEY` | Lets a Claude model read messages in two-device mode. Without it, or if a call fails, rules read them. |
| `AGENDA_MODEL` | Chooses a different Claude model. |
| `PUBLIC_SITE_URL` | Your public address, used in link previews. |
| `NEXT_PUBLIC_REPO_URL` | Adds a GitHub link to the header. |

**The live site** is a static copy on GitHub Pages, [published on every push](.github/workflows/pages.yml). It runs the whole demo in the browser. Two-device mode is left out because it needs a server.

**Deploying to Vercel:** import the repository. The one-screen demo needs no settings. Two-device mode needs `DATABASE_URL`, because serverless requests don’t share memory, and its button stays hidden until you set it.

## Tests

```sh
npm test                    # engine, messages and server
npm run test:integration    # a temporary PostgreSQL database
npx playwright install chromium
npm run build && npm run test:e2e
```

There are 55 tests. One of them runs 1,600 random actions, including cancelled deliveries and broken ovens. After each one it checks that no oven is overbooked and no ingredient goes below zero, and at the end, that every order with a deposit was made. The browser tests also run automated accessibility checks. [The full record](docs/VERIFICATION.md) lists what has not been tested.

## What’s real and what isn’t

The decisions, forecast, repairs, rewind and two-device mode all work. Marigold Bakery is fictional, along with its suppliers, its bank balance and its week in June 2026. Payments are simulated. Agenda is not connected to a bank, a card processor or a messaging service, and there is one oven and one owner per shop.

## License

[MIT](LICENSE). The typeface, Rethink Sans, has [its own license](docs/licenses/RethinkSans.txt).

Built by [Rishitha Muddana](https://github.com/rishitha-muddana).
