import cron from 'node-cron'
import { fetchPortfolioQuotes, fetchPortfolioNews } from '@stock-advisor/data-fetcher'
import { analyzePortfolio, type AnalysisReport, type Portfolio } from '@stock-advisor/ai-analyzer'

type ReportCallback = (report: AnalysisReport) => void

export function scheduleAnalysis(
  getPortfolio: () => Omit<Portfolio, 'quotes' | 'news'> & { sectors?: string[] },
  callback: ReportCallback
): void {
  // 08:00, 13:00, 19:00 по локальному времени
  cron.schedule('0 8,13,19 * * *', async () => {
    await runAnalysis(getPortfolio, callback)
  })
}

export async function runAnalysis(
  getPortfolio: () => Omit<Portfolio, 'quotes' | 'news'> & { sectors?: string[] },
  callback: ReportCallback
): Promise<void> {
  try {
    const base = getPortfolio()
    const tickers = base.holdings.map((h) => h.ticker)
    const [quotes, news] = await Promise.all([
      fetchPortfolioQuotes(tickers),
      fetchPortfolioNews(tickers, 4)
    ])
    const report = await analyzePortfolio({ ...base, quotes, news })
    callback(report)
  } catch (err) {
    console.error('[scheduler] analysis failed:', err)
    throw err
  }
}
