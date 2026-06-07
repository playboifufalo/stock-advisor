# Stock Advisor

Desktop application for personal stock portfolio analysis with AI-powered recommendations, powered by Claude AI.

The app runs in the system tray and automatically analyzes your portfolio **3 times a day** (08:00 / 13:00 / 19:00), fetching live quotes and news, then generating investment insights in Russian via Claude API.

---

## Features

- **Live stock quotes** via Yahoo Finance (no API key required)
- **AI portfolio analysis** using Claude — context-aware recommendations with reasoning
- **Scheduled analysis** at 08:00, 13:00, 19:00 local time
- **News feed** — per-ticker news with AI summaries
- **Deep analysis** — ask questions about your portfolio
- **System tray** integration with desktop notifications
- **Floating price widget** for quick price checks
- **Local storage only** — all data stays on your machine (electron-store)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop | Electron 28 |
| UI | React 18 + TypeScript 5 + Tailwind CSS 3 |
| Build | Vite 5 |
| AI | Anthropic Claude (`@anthropic-ai/sdk`) |
| Data | Yahoo Finance API (via axios) |
| Scheduling | node-cron |
| Charts | recharts |
| Storage | electron-store |

---

## Architecture

```
Yahoo Finance API  ──┐
                     ▼
              packages/data-fetcher    (quotes, news, article parsing)
                     │
              packages/ai-analyzer     (Claude API — analysis, summaries)
                     │
              packages/scheduler       (cron: 08:00 / 13:00 / 19:00)
                     │
              apps/desktop/src/main.ts (Electron: windows, tray, IPC, store)
                     │
              apps/desktop/src/renderer (React UI)
                     │
         ┌───────────┴──────────────┐
     Dashboard   NewsFeed   DeepAnalysis   Settings
```

---

## Project Structure

```
stock-advisor/
├── apps/
│   └── desktop/
│       ├── src/
│       │   ├── main.ts              # Electron main process
│       │   ├── preload.ts           # Secure IPC bridge
│       │   └── renderer/            # React UI
│       │       ├── App.tsx
│       │       ├── components/
│       │       │   ├── Dashboard.tsx
│       │       │   ├── PriceChart.tsx
│       │       │   ├── NewsFeed.tsx
│       │       │   ├── StockNews.tsx
│       │       │   ├── DeepAnalysis.tsx
│       │       │   ├── Settings.tsx
│       │       │   └── Onboarding.tsx
│       │       └── main.tsx
│       ├── electron-builder.yml
│       ├── vite.config.mts
│       └── package.json
├── packages/
│   ├── data-fetcher/    # Yahoo Finance client
│   ├── ai-analyzer/     # Claude API client
│   └── scheduler/       # Cron scheduler
├── .env.example
├── package.json         # npm workspaces root
└── tsconfig.base.json
```

---

## Installation

### Prerequisites

- Node.js 18+
- npm 8+ (workspaces support)
- Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

### Setup

```bash
git clone https://github.com/yourusername/stock-advisor.git
cd stock-advisor
npm install
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### Run in development

```bash
npm run dev
```

Starts the Vite dev server (port 5173) and Electron with hot reload.

### Build for production

```bash
npm run build          # current platform
npm run build:mac      # macOS (DMG, x64 + arm64)
npm run build:win      # Windows (NSIS installer)
```

Output goes to `apps/desktop/dist-app/`.

---

## Configuration

`.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...       # Required — Claude API
ALPHA_VANTAGE_KEY=                 # Optional — fallback stock data source
```

---

## API Keys

| Service | Variable | Where to get | Cost |
|---|---|---|---|
| Anthropic Claude | `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) | Pay-per-use |
| Yahoo Finance | — | — | Free, no key needed |
| Alpha Vantage | `ALPHA_VANTAGE_KEY` | [alphavantage.co](https://www.alphavantage.co) | Free tier: 25 req/day |

---

## Local Data Storage

All data is stored locally via `electron-store`. No server, no cloud sync.

| OS | Location |
|---|---|
| macOS | `~/Library/Application Support/stock-advisor/config.json` |
| Windows | `%APPDATA%\stock-advisor\config.json` |
| Linux | `~/.config/stock-advisor/config.json` |

Schema:
```typescript
{
  tickers: string[]
  horizon: string
  riskProfile: string
  holdings: { ticker: string; shares: number; avgPrice: number }[]
  history: AnalysisReport[]   // last 30 reports
}
```

---

## Limitations

- **No price prediction** — AI recommendations are based on news context and your profile, not algorithmic forecasts.
- **15-minute data delay** — Yahoo Finance free tier has a 15-minute delay on quotes.
- **API token usage** — large portfolios (10+ tickers) will consume more Anthropic tokens per analysis.
- **Offline** — analysis requires an internet connection; the app falls back to the last saved report.
