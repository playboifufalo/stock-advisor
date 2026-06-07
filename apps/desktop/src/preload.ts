import { contextBridge, ipcRenderer } from 'electron'
import type { AnalysisReport, ArticleSummary, DeepAnalysisReport } from '@stock-advisor/ai-analyzer'
import type { NewsItem, TickerSearchResult, DigestItem } from '@stock-advisor/data-fetcher'

type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

function unwrap<T>(result: IpcResult<T>): T {
  if (!result.ok) throw new Error(result.error)
  return result.data
}

contextBridge.exposeInMainWorld('api', {
  getPortfolio:       () => ipcRenderer.invoke('get-portfolio'),
  savePortfolio:      (d: unknown) => ipcRenderer.invoke('save-portfolio', d),
  getUserProfile:     () => ipcRenderer.invoke('get-user-profile'),
  saveUserProfile:    (p: unknown) => ipcRenderer.invoke('save-user-profile', p),
  getLivePrices:      () => ipcRenderer.invoke('get-live-prices')
    .then((r: IpcResult<unknown>) => unwrap(r)),
  analyzeNow:         (): Promise<void> => ipcRenderer.invoke('analyze-now')
    .then((r: IpcResult<void>) => unwrap(r)),
  getNews:            (): Promise<NewsItem[]> => ipcRenderer.invoke('get-news')
    .then((r: IpcResult<NewsItem[]>) => unwrap(r)),
  summarizeArticle:   (url: string, title: string, ticker: string) =>
    ipcRenderer.invoke('summarize-article', url, title, ticker)
      .then((r: IpcResult<{ summary: ArticleSummary; articleText: string }>) => unwrap(r)),
  deepAnalyze:        (q: string): Promise<DeepAnalysisReport> =>
    ipcRenderer.invoke('deep-analyze', q)
      .then((r: IpcResult<DeepAnalysisReport>) => unwrap(r)),
  getDeepHistory:     (): Promise<DeepAnalysisReport[]> => ipcRenderer.invoke('get-deep-history'),
  searchTickers:      (q: string): Promise<TickerSearchResult[]> =>
    ipcRenderer.invoke('search-tickers', q)
      .then((r: IpcResult<TickerSearchResult[]>) => unwrap(r)),
  fetchQuote:         (ticker: string) =>
    ipcRenderer.invoke('fetch-quote', ticker)
      .then((r: IpcResult<{ ticker: string; price: number; change: number; changeAbs: number }>) => unwrap(r)),
  fetchArticle:       (url: string): Promise<string> =>
    ipcRenderer.invoke('fetch-article', url)
      .then((r: IpcResult<string>) => unwrap(r)),
  getSectorNews:      (tickers: string[]): Promise<NewsItem[]> =>
    ipcRenderer.invoke('get-sector-news', tickers)
      .then((r: IpcResult<NewsItem[]>) => unwrap(r)),
  getDigest:          (): Promise<DigestItem[]> =>
    ipcRenderer.invoke('get-digest')
      .then((r: IpcResult<DigestItem[]>) => unwrap(r)),
  getLoginItem:       (): Promise<boolean> =>
    ipcRenderer.invoke('get-login-item')
      .then((r: IpcResult<boolean>) => unwrap(r)),
  setLoginItem:       (enabled: boolean): Promise<void> =>
    ipcRenderer.invoke('set-login-item', enabled)
      .then((r: IpcResult<void>) => unwrap(r)),
  openLink:           (url: string) => { ipcRenderer.invoke('open-link', url) },
  closeWidget:        () => { ipcRenderer.invoke('close-widget') },
  onUpdate:           (cb: (report: AnalysisReport) => void) => {
    const h = (_: Electron.IpcRendererEvent, r: AnalysisReport) => cb(r)
    ipcRenderer.on('analysis-update', h)
    return () => ipcRenderer.removeListener('analysis-update', h)
  }
})
