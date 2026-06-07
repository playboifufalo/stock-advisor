import { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage, shell } from 'electron'
import path from 'path'
import dotenv from 'dotenv'
import Store from 'electron-store'

dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

import { scheduleAnalysis, runAnalysis } from '@stock-advisor/scheduler'
import type { AnalysisReport, Holding, DeepAnalysisReport } from '@stock-advisor/ai-analyzer'
import { fetchPortfolioNews, fetchArticleContent, fetchPortfolioQuotes, fetchQuote, searchTickers, fetchDigestNews } from '@stock-advisor/data-fetcher'
import { summarizeNewsItem, deepAnalyze } from '@stock-advisor/ai-analyzer'

interface UserProfile {
  name: string
  sectors: string[]
  onboarded: boolean
}

interface StoreSchema {
  horizon: string
  riskProfile: string
  holdings: Holding[]
  history: AnalysisReport[]
  deepHistory: DeepAnalysisReport[]
  userProfile: UserProfile
}

const store = new Store<StoreSchema>({
  defaults: {
    horizon: '3–5 лет',
    riskProfile: 'умеренный',
    holdings: [],
    history: [],
    deepHistory: [],
    userProfile: { name: '', sectors: [], onboarded: false }
  }
})

// ── Migration: old formats → purchases[] ─────────────────────────────────────
type AnyHolding = {
  ticker: string
  purchases?: Holding['purchases']
  invested?: number
  shares?: number
  avgPrice?: number
}

const rawHoldings = store.get('holdings') as unknown as AnyHolding[]
const migratedHoldings: Holding[] = rawHoldings.map((h) => {
  if (h.purchases) return h as Holding
  const invested = h.invested ?? (h.shares ?? 0) * (h.avgPrice ?? 0)
  return {
    ticker: h.ticker,
    purchases: [{
      id: `legacy-${h.ticker}`,
      date: new Date().toISOString().slice(0, 10),
      amount: invested,
      ...(h.shares && h.avgPrice ? { shares: h.shares, priceAtPurchase: h.avgPrice } : {})
    }]
  }
})
if (rawHoldings.length) store.set('holdings', migratedHoldings)

// ── Windows ───────────────────────────────────────────────────────────────────
let win: BrowserWindow | null = null
let widgetWin: BrowserWindow | null = null
let tray: Tray | null = null

function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 900, minHeight: 600,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#fffaf7',
    icon: path.join(__dirname, '../../assets/icon.icns'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools()
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  win.on('close', (e) => {
    if (!(app as unknown as { isQuiting: boolean }).isQuiting) {
      e.preventDefault()
      win?.hide()
    }
  })
}

function createWidgetWindow() {
  widgetWin = new BrowserWindow({
    width: 360, height: 480,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    backgroundColor: '#fffaf7',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (process.env.NODE_ENV === 'development') {
    widgetWin.loadURL('http://localhost:5173/?mode=widget')
  } else {
    widgetWin.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'widget' } })
  }

  widgetWin.on('blur', () => widgetWin?.hide())
}

function toggleWidget() {
  if (!widgetWin) return
  if (widgetWin.isVisible()) {
    widgetWin.hide()
  } else {
    const bounds = tray?.getBounds()
    if (bounds) {
      const x = Math.round(bounds.x + bounds.width / 2 - 180)
      const y = bounds.y > 400 ? bounds.y - 490 : bounds.y + bounds.height + 4
      widgetWin.setPosition(x, y)
    }
    widgetWin.show()
    widgetWin.focus()
  }
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '../../assets/tray-icon.png'))
  icon.setTemplateImage(true)
  tray = new Tray(icon)

  tray.setToolTip('Stock Advisor')
  tray.on('click', () => toggleWidget())
  tray.on('right-click', () => {
    const menu = Menu.buildFromTemplate([
      { label: 'Открыть приложение', click: () => win?.show() },
      { label: 'Анализ сейчас', click: () => triggerAnalysis() },
      { type: 'separator' },
      { label: 'Выход', click: () => { ;(app as any).isQuiting = true; app.quit() } }
    ])
    tray?.popUpContextMenu(menu)
  })
}

// ── Analysis ──────────────────────────────────────────────────────────────────
function onReport(report: AnalysisReport) {
  const history = store.get('history')
  store.set('history', [report, ...history].slice(0, 30))
  new Notification({ title: 'Обновление портфеля', body: report.summary }).show()
  win?.webContents.send('analysis-update', report)
  widgetWin?.webContents.send('analysis-update', report)
}

async function triggerAnalysis() {
  const profile = store.get('userProfile')
  await runAnalysis(
    () => ({
      holdings: store.get('holdings'),
      horizon: store.get('horizon'),
      riskProfile: store.get('riskProfile'),
      sectors: profile.sectors
    }),
    onReport
  )
}

// ── App lifecycle ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow()
  createTray()
  createWidgetWindow()
  scheduleAnalysis(
    () => ({
      holdings: store.get('holdings'),
      horizon: store.get('horizon'),
      riskProfile: store.get('riskProfile'),
      sectors: store.get('userProfile').sectors
    }),
    onReport
  )
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (!win || !win.isVisible()) win?.show() })

// ── IPC ───────────────────────────────────────────────────────────────────────
ipcMain.handle('get-portfolio', () => ({
  holdings: store.get('holdings'),
  horizon: store.get('horizon'),
  riskProfile: store.get('riskProfile'),
  history: store.get('history')
}))

ipcMain.handle('save-portfolio', (_e, data: Partial<StoreSchema>) => {
  if (data.holdings) store.set('holdings', data.holdings)
  if (data.horizon) store.set('horizon', data.horizon)
  if (data.riskProfile) store.set('riskProfile', data.riskProfile)
})

ipcMain.handle('get-user-profile', () => store.get('userProfile'))
ipcMain.handle('save-user-profile', (_e, profile: UserProfile) => store.set('userProfile', profile))

ipcMain.handle('get-live-prices', async () => {
  try {
    const holdings = store.get('holdings')
    if (!holdings.length) return { ok: true, data: [] }
    const quotes = await fetchPortfolioQuotes(holdings.map((h) => h.ticker))
    const data = quotes.map((q) => ({
      ticker: q.ticker,
      price: q.price,
      change: q.change,
      changeAbs: q.history.length >= 2
        ? q.price - (q.history.at(-2)?.close ?? q.price)
        : 0
    }))
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
})

ipcMain.handle('analyze-now', async () => {
  try { await triggerAnalysis(); return { ok: true } }
  catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('get-news', async () => {
  try {
    const tickers = store.get('holdings').map((h) => h.ticker)
    if (!tickers.length) return { ok: true, data: [] }
    return { ok: true, data: await fetchPortfolioNews(tickers, 5) }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('fetch-article', async (_e, url: string) => {
  try {
    const text = await fetchArticleContent(url)
    return { ok: true, data: text }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('summarize-article', async (_e, url: string, title: string, ticker: string) => {
  try {
    const articleText = await fetchArticleContent(url).catch(() => '')
    const summary = await summarizeNewsItem(title, articleText, ticker)
    return { ok: true, data: { summary, articleText } }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('deep-analyze', async (_e, question: string) => {
  try {
    const holdings = store.get('holdings')
    const profile = store.get('userProfile')
    const quotes = await fetchPortfolioQuotes(holdings.map((h) => h.ticker))
    const result = await deepAnalyze(
      { holdings, quotes, horizon: store.get('horizon'), riskProfile: store.get('riskProfile'), sectors: profile.sectors },
      question
    )
    store.set('deepHistory', [result, ...store.get('deepHistory')].slice(0, 50))
    return { ok: true, data: result }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('get-deep-history', () => store.get('deepHistory'))
ipcMain.handle('search-tickers', async (_e, query: string) => {
  try {
    const results = await searchTickers(query)
    return { ok: true, data: results }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('fetch-quote', async (_e, ticker: string) => {
  try {
    const q = await fetchQuote(ticker)
    return { ok: true, data: { ticker: q.ticker, price: q.price, change: q.change, changeAbs: q.changeAbs } }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('get-sector-news', async (_e, tickers: string[]) => {
  try {
    if (!tickers.length) return { ok: true, data: [] }
    const data = await fetchPortfolioNews(tickers, 4)
    return { ok: true, data }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('get-digest', async () => {
  try {
    const data = await fetchDigestNews()
    return { ok: true, data }
  } catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
})

ipcMain.handle('get-login-item', () => {
  return { ok: true, data: app.getLoginItemSettings().openAtLogin }
})

ipcMain.handle('set-login-item', (_e, enabled: boolean) => {
  app.setLoginItemSettings({ openAtLogin: enabled })
  return { ok: true }
})

ipcMain.handle('open-link', (_e, url: string) => { shell.openExternal(url) })
ipcMain.handle('close-widget', () => { widgetWin?.hide() })
