# Stock Advisor — Desktop App

Electron-приложение для анализа личного портфеля акций с AI-рекомендациями 3 раза в день.

---

## Содержание

- [Обзор](#обзор)
- [Архитектура](#архитектура)
- [Структура монорепо](#структура-монорепо)
- [Установка](#установка)
- [Конфигурация](#конфигурация)
- [Пакеты](#пакеты)
  - [data-fetcher](#data-fetcher)
  - [ai-analyzer](#ai-analyzer)
  - [scheduler](#scheduler)
- [Electron-приложение](#electron-приложение)
- [Хранилище](#хранилище)
- [Сборка и дистрибуция](#сборка-и-дистрибуция)
- [API-ключи](#api-ключи)
- [Ограничения](#ограничения)

---

## Обзор

Приложение запускается в системном трее, три раза в день получает котировки и новости по твоим тикерам, отправляет их в Claude API и показывает краткий анализ с обоснованными советами.

**Стек:** Electron · React · Vite · TypeScript · Tailwind · node-cron · electron-store

---

## Архитектура

```
Источники данных
  Yahoo Finance API (котировки, история)
  Anthropic Claude API (анализ, новости)
        │
        ▼
packages/ (общая логика)
  data-fetcher   →   получение цен и истории
  ai-analyzer    →   анализ через Claude API
  scheduler      →   запуск в 08:00 / 13:00 / 19:00
        │
        ▼
apps/desktop (Electron)
  main.ts        →   окно, tray, уведомления, IPC
  preload.ts     →   безопасный мост main ↔ renderer
        │
        ▼
renderer (React UI)
  Дашборд · График цены · Новости · Советы · Настройки

electron-store   →   локальное хранилище (тикеры, история, профиль)
```

---

## Структура монорепо

```
stock-advisor/
├── apps/
│   └── desktop/
│       ├── src/
│       │   ├── main.ts
│       │   ├── preload.ts
│       │   └── renderer/
│       │       ├── App.tsx
│       │       ├── components/
│       │       │   ├── Dashboard.tsx
│       │       │   ├── PriceChart.tsx
│       │       │   ├── NewsFeed.tsx
│       │       │   └── Settings.tsx
│       │       └── main.tsx
│       ├── electron-builder.yml
│       ├── vite.config.ts
│       └── package.json
├── packages/
│   ├── data-fetcher/
│   │   ├── src/index.ts
│   │   └── package.json
│   ├── ai-analyzer/
│   │   ├── src/index.ts
│   │   └── package.json
│   └── scheduler/
│       ├── src/index.ts
│       └── package.json
├── package.json          # корневой (workspaces)
└── .env
```

---

## Установка

### Требования

- Node.js 18+
- npm 8+ (workspaces support)

### Клонирование и установка зависимостей

```bash
git clone https://github.com/you/stock-advisor.git
cd stock-advisor
npm install
```

### Переменные окружения

```bash
cp .env.example .env
# заполни ANTHROPIC_API_KEY
```

### Запуск в режиме разработки

```bash
npm run dev
```

### Сборка

```bash
npm run build
```

---

## Конфигурация

`.env`:
```env
ANTHROPIC_API_KEY=sk-ant-...
```

`.env.example`:
```env
ANTHROPIC_API_KEY=
```

Корневой `package.json`:
```json
{
  "name": "stock-advisor",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "npm run dev --workspace=apps/desktop",
    "build": "npm run build --workspace=apps/desktop"
  }
}
```

---

## Пакеты

### data-fetcher

Получает котировки и историю цен через Yahoo Finance (без API-ключа).

**Установка зависимостей:**
```bash
cd packages/data-fetcher
npm install axios
```

**`src/index.ts`:**
```typescript
import axios from 'axios'

export interface Quote {
  ticker: string
  price: number
  change: number
  history: { date: Date; close: number }[]
}

export async function fetchQuote(ticker: string): Promise<Quote> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`
  const { data } = await axios.get(url, {
    params: { interval: '1d', range: '3mo' }
  })
  const result = data.chart.result[0]
  return {
    ticker,
    price: result.meta.regularMarketPrice,
    change: result.meta.regularMarketChangePercent,
    history: result.timestamp.map((t: number, i: number) => ({
      date: new Date(t * 1000),
      close: result.indicators.quote[0].close[i]
    }))
  }
}

export async function fetchPortfolioQuotes(tickers: string[]): Promise<Quote[]> {
  return Promise.all(tickers.map(fetchQuote))
}
```

**`package.json`:**
```json
{
  "name": "@stock-advisor/data-fetcher",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc"
  },
  "dependencies": {
    "axios": "^1.6.0"
  }
}
```

---

### ai-analyzer

Отправляет данные портфеля и котировок в Claude API, получает анализ и рекомендации.

**Установка зависимостей:**
```bash
cd packages/ai-analyzer
npm install @anthropic-ai/sdk
```

**`src/index.ts`:**
```typescript
import Anthropic from '@anthropic-ai/sdk'
import type { Quote } from '@stock-advisor/data-fetcher'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface Portfolio {
  holdings: { ticker: string; shares: number; avgPrice: number }[]
  quotes: Quote[]
  horizon: string
  riskProfile: string
}

export interface AnalysisReport {
  summary: string
  recommendations: string[]
  timestamp: Date
}

const SYSTEM_PROMPT = `Ты инвестиционный ассистент для начинающего инвестора.
Правила:
- Давай конкретные советы с обоснованием ("держи, потому что...")
- Не обещай предсказывать точные цены
- Учитывай горизонт инвестирования и риск-профиль
- Если новостей нет — скажи об этом честно
- Отвечай на русском языке`

export async function analyzePortfolio(portfolio: Portfolio): Promise<AnalysisReport> {
  const holdingsText = portfolio.holdings.map(h => {
    const quote = portfolio.quotes.find(q => q.ticker === h.ticker)
    const currentValue = (quote?.price ?? 0) * h.shares
    const pnl = quote ? ((quote.price - h.avgPrice) / h.avgPrice * 100).toFixed(1) : 'N/A'
    return `${h.ticker}: ${h.shares} акций, средняя цена $${h.avgPrice}, текущая $${quote?.price ?? 'N/A'}, P&L ${pnl}%, изменение за день ${quote?.change.toFixed(2) ?? 'N/A'}%`
  }).join('\n')

  const msg = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: `Горизонт: ${portfolio.horizon}. Риск-профиль: ${portfolio.riskProfile}.

Мой портфель:
${holdingsText}

Что важного произошло сегодня по этим бумагам и рынкам США/Европы? Что мне с этим делать?`
    }]
  })

  const text = msg.content[0].type === 'text' ? msg.content[0].text : ''
  const lines = text.split('\n').filter(Boolean)

  return {
    summary: lines[0] ?? text,
    recommendations: lines.slice(1),
    timestamp: new Date()
  }
}
```

**`package.json`:**
```json
{
  "name": "@stock-advisor/ai-analyzer",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.24.0"
  }
}
```

---

### scheduler

Запускает анализ по расписанию три раза в день.

**Установка зависимостей:**
```bash
cd packages/scheduler
npm install node-cron
npm install -D @types/node-cron
```

**`src/index.ts`:**
```typescript
import cron from 'node-cron'
import { fetchPortfolioQuotes } from '@stock-advisor/data-fetcher'
import { analyzePortfolio, type AnalysisReport, type Portfolio } from '@stock-advisor/ai-analyzer'

type ReportCallback = (report: AnalysisReport) => void

export function scheduleAnalysis(
  getPortfolio: () => Omit<Portfolio, 'quotes'>,
  callback: ReportCallback
): void {
  // 08:00, 13:00, 19:00 по локальному времени
  cron.schedule('0 8,13,19 * * *', async () => {
    await runAnalysis(getPortfolio, callback)
  })
}

export async function runAnalysis(
  getPortfolio: () => Omit<Portfolio, 'quotes'>,
  callback: ReportCallback
): Promise<void> {
  try {
    const base = getPortfolio()
    const quotes = await fetchPortfolioQuotes(base.holdings.map(h => h.ticker))
    const report = await analyzePortfolio({ ...base, quotes })
    callback(report)
  } catch (err) {
    console.error('[scheduler] analysis failed:', err)
  }
}
```

**`package.json`:**
```json
{
  "name": "@stock-advisor/scheduler",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc"
  },
  "dependencies": {
    "node-cron": "^3.0.3",
    "@stock-advisor/data-fetcher": "*",
    "@stock-advisor/ai-analyzer": "*"
  }
}
```

---

## Electron-приложение

### `apps/desktop/src/main.ts`

```typescript
import { app, BrowserWindow, Tray, Notification, ipcMain, nativeImage } from 'electron'
import path from 'path'
import Store from 'electron-store'
import { scheduleAnalysis, runAnalysis } from '@stock-advisor/scheduler'
import type { AnalysisReport } from '@stock-advisor/ai-analyzer'

const store = new Store<{
  tickers: string[]
  horizon: string
  riskProfile: string
  holdings: { ticker: string; shares: number; avgPrice: number }[]
  history: AnalysisReport[]
}>({
  defaults: {
    tickers: ['AAPL', 'MSFT', 'ASML'],
    horizon: '3–5 лет',
    riskProfile: 'умеренный',
    holdings: [],
    history: []
  }
})

let win: BrowserWindow | null = null

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function onReport(report: AnalysisReport) {
  const history = store.get('history')
  store.set('history', [report, ...history].slice(0, 30))

  new Notification({
    title: 'Обновление портфеля',
    body: report.summary
  }).show()

  win?.webContents.send('analysis-update', report)
}

app.whenReady().then(() => {
  createWindow()

  scheduleAnalysis(
    () => ({
      holdings: store.get('holdings'),
      horizon: store.get('horizon'),
      riskProfile: store.get('riskProfile')
    }),
    onReport
  )
})

ipcMain.handle('get-portfolio', () => ({
  holdings: store.get('holdings'),
  horizon: store.get('horizon'),
  riskProfile: store.get('riskProfile'),
  history: store.get('history')
}))

ipcMain.handle('save-portfolio', (_, data) => {
  store.set('holdings', data.holdings)
  store.set('horizon', data.horizon)
  store.set('riskProfile', data.riskProfile)
})

ipcMain.handle('analyze-now', async () => {
  await runAnalysis(
    () => ({
      holdings: store.get('holdings'),
      horizon: store.get('horizon'),
      riskProfile: store.get('riskProfile')
    }),
    onReport
  )
})
```

### `apps/desktop/src/preload.ts`

```typescript
import { contextBridge, ipcRenderer } from 'electron'
import type { AnalysisReport } from '@stock-advisor/ai-analyzer'

contextBridge.exposeInMainWorld('api', {
  getPortfolio: () => ipcRenderer.invoke('get-portfolio'),
  savePortfolio: (data: any) => ipcRenderer.invoke('save-portfolio', data),
  analyzeNow: () => ipcRenderer.invoke('analyze-now'),
  onUpdate: (cb: (report: AnalysisReport) => void) =>
    ipcRenderer.on('analysis-update', (_, report) => cb(report))
})
```

---

## Хранилище

`electron-store` хранит все данные локально в JSON-файле без сервера.

Расположение файла:
- macOS: `~/Library/Application Support/stock-advisor/config.json`
- Windows: `%APPDATA%\stock-advisor\config.json`
- Linux: `~/.config/stock-advisor/config.json`

Схема:
```typescript
{
  tickers: string[]                                          // список тикеров
  horizon: string                                            // горизонт инвестирования
  riskProfile: string                                        // риск-профиль
  holdings: { ticker: string; shares: number; avgPrice: number }[]
  history: AnalysisReport[]                                  // последние 30 отчётов
}
```

---

## Сборка и дистрибуция

`apps/desktop/electron-builder.yml`:
```yaml
appId: com.you.stock-advisor
productName: Stock Advisor
directories:
  output: dist-app
files:
  - dist/**/*
  - node_modules/**/*
mac:
  target:
    - target: dmg
      arch: [x64, arm64]
win:
  target: nsis
linux:
  target: AppImage
```

`apps/desktop/package.json` (scripts):
```json
{
  "scripts": {
    "dev": "concurrently \"vite\" \"wait-on http://localhost:5173 && electron .\"",
    "build": "vite build && tsc -p tsconfig.electron.json && electron-builder",
    "build:mac": "npm run build -- --mac",
    "build:win": "npm run build -- --win"
  }
}
```

---

## API-ключи

| Сервис | Ключ | Где получить | Стоимость |
|---|---|---|---|
| Anthropic Claude | `ANTHROPIC_API_KEY` | console.anthropic.com | Pay-per-use |
| Yahoo Finance | не нужен | — | Бесплатно |
| Alpha Vantage | `ALPHA_VANTAGE_KEY` | alphavantage.co | Бесплатный tier: 25 req/day |

Alpha Vantage опционален — используется как запасной источник, если Yahoo Finance недоступен.

---

## Ограничения

- **Предсказание цен** — AI не предсказывает движения рынка. Советы основаны на контексте новостей и твоём профиле, не на алгоритмическом прогнозе.
- **Задержка данных** — Yahoo Finance даёт данные с задержкой 15 минут для бесплатного доступа.
- **Лимиты API** — при большом портфеле (10+ тикеров) следи за расходом токенов Anthropic.
- **Офлайн** — без интернета анализ не запустится; приложение покажет последний сохранённый отчёт.
