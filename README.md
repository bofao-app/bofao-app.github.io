# Bofao

Bofao is a free app for learning how money, investing, trading and crypto work.
It has lessons, quizzes, financial history, profiles of famous investors, real market data,
and a practice account with **$10,000 in virtual money** (capped at $1 billion).

**No real money, ever.** Nothing can be deposited, withdrawn or won. Bofao teaches; it never gives investment advice.

Live site: https://bofao-app.github.io/

## What works right away
- Lessons, quizzes, glossary, history, people, badges, streaks and XP
- Real crypto prices and charts (CoinGecko, free, no key)
- Stock charts for thousands of companies (TradingView widgets, free, no key)
- Practice trading crypto with virtual money
- 8 languages: English, Spanish, French, German, Portuguese, Chinese, Japanese, Korean
  (Arabic and Hindi are coming next)

## Live stock prices (each visitor does this for themselves)
Free stock-data plans are for personal use only, so each person adds their own free key:
1. Make a free account at https://finnhub.io (no card).
2. Copy the API key from the Finnhub dashboard.
3. In Bofao, open **Settings → Market data**, paste the key, tap **Connect**.

The key stays in that person's browser. Never put a key in this repo.

## Bofao AI (optional, free)
Bofao AI needs a small free helper on Cloudflare. Until it's set up, the AI page says
"not connected" and everything else works normally.

1. Make a free account at https://dash.cloudflare.com (no card needed).
2. Go to **Workers & Pages → Create → Create Worker**, name it `bofao-ai`, click **Deploy**.
3. Click **Edit code**, delete everything, paste in `cloudflare/bofao-ai-worker.js` from this repo, click **Deploy**.
4. Go to the Worker's **Settings → Bindings → Add → Workers AI**, name it `AI`, save.
5. Copy the Worker's address (it looks like `https://bofao-ai.YOURNAME.workers.dev`).
6. In this repo, open `js/config.js` and put that address between the quotes on the `AI_URL` line. Commit.

No passwords or API keys go in this repo. The free Cloudflare plan includes a daily AI allowance,
and the helper limits how many questions each visitor can ask per day.

## How it's built
Plain HTML, CSS and JavaScript (no build step), hosted on GitHub Pages.
- `index.html`, `css/`, `js/` – the app
- `i18n/` – interface text for each language
- `content/en/` – lessons, history, people, companies and glossary
- `data/universe.json` – the stocks and funds in Bofao's library
- `cloudflare/` – the free AI helper
