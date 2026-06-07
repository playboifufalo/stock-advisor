import axios from 'axios'
import { parseHTML } from 'linkedom'
import { Readability } from '@mozilla/readability'

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
}

export interface Quote {
  ticker: string
  price: number
  change: number
  changeAbs: number
  history: { date: Date; close: number }[]
}

export interface TickerSearchResult {
  ticker: string
  name: string
  exchange: string
}

export interface NewsItem {
  ticker: string
  title: string
  publisher: string
  link: string
  publishedAt: Date
  summary?: string
}

export async function fetchQuote(ticker: string): Promise<Quote> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`
  const { data } = await axios.get(url, {
    params: { interval: '1d', range: '3mo' },
    headers: YF_HEADERS
  })
  const result = data.chart.result[0]
  const closes: (number | null)[] = result.indicators.quote[0].close
  const prevClose = result.meta.chartPreviousClose ?? result.meta.previousClose ?? result.meta.regularMarketPrice
  const price = result.meta.regularMarketPrice

  return {
    ticker,
    price,
    change: result.meta.regularMarketChangePercent ?? 0,
    changeAbs: price - (prevClose ?? price),
    history: result.timestamp
      .map((t: number, i: number) => ({
        date: new Date(t * 1000),
        close: closes[i]
      }))
      .filter((p: { date: Date; close: number | null }) => p.close != null) as {
      date: Date
      close: number
    }[]
  }
}

export async function searchTickers(query: string): Promise<TickerSearchResult[]> {
  try {
    const { data } = await axios.get('https://query1.finance.yahoo.com/v1/finance/search', {
      params: { q: query, quotesCount: 8, newsCount: 0, enableFuzzyQuery: false, lang: 'en-US' },
      headers: YF_HEADERS
    })
    return (data.quotes ?? [])
      .filter((q: { quoteType?: string }) => q.quoteType === 'EQUITY' || q.quoteType === 'ETF')
      .slice(0, 6)
      .map((q: { symbol: string; shortname?: string; longname?: string; exchange?: string }) => ({
        ticker: q.symbol,
        name: q.shortname ?? q.longname ?? q.symbol,
        exchange: q.exchange ?? ''
      }))
  } catch {
    return []
  }
}

export async function fetchPortfolioQuotes(tickers: string[]): Promise<Quote[]> {
  return Promise.all(tickers.map(fetchQuote))
}

export async function fetchNews(ticker: string, count = 5): Promise<NewsItem[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search`
    const { data } = await axios.get(url, {
      params: { q: ticker, newsCount: count, enableCb: false, enableNavLinks: false },
      headers: YF_HEADERS
    })

    const items: NewsItem[] = (data.news ?? []).slice(0, count).map((n: {
      title: string
      publisher: string
      link: string
      providerPublishTime: number
      summary?: string
    }) => ({
      ticker,
      title: n.title,
      publisher: n.publisher,
      link: n.link,
      publishedAt: new Date(n.providerPublishTime * 1000),
      summary: n.summary
    }))

    return items
  } catch {
    return []
  }
}

export async function fetchPortfolioNews(tickers: string[], perTicker = 3): Promise<NewsItem[]> {
  const results = await Promise.allSettled(tickers.map((t) => fetchNews(t, perTicker)))
  return results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
}

const COOKIE_WORDS = /\b(cookie|cookies|consent|gdpr|accept all|privacy policy|we use|персональн|подписк|subscription required|subscribe to)/gi

function isUsableText(text: string): boolean {
  if (text.length < 150) return false
  const words = text.split(/\s+/).length
  const hits = (text.match(COOKIE_WORDS) ?? []).length
  return hits / words < 0.04
}

// Remove noise elements by tag name patterns in raw HTML before parsing
// More reliable than querySelectorAll in linkedom for attribute selectors
function stripNoiseFromHtml(html: string): string {
  return html
    // Remove entire tag blocks for non-content elements
    .replace(/<(script|style|noscript|svg|iframe)[^>]*>[\s\S]*?<\/\1>/gi, '')
    // Remove elements whose id/class contains noise keywords (open tags with content removed below)
    .replace(/<[^>]*(id|class)="[^"]*(?:cookie|consent|gdpr|popup|modal|overlay|banner|paywall|subscribe|dialog|notification)[^"]*"[^>]*>/gi, '<div style="display:none">')
}

function extractMetaFallback(html: string): string {
  const og = html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]{80,})"/i)
    ?? html.match(/<meta[^>]+content="([^"]{80,})"[^>]+property="og:description"/i)
  if (og) return og[1]
  const desc = html.match(/<meta[^>]+name="description"[^>]+content="([^"]{80,})"/i)
    ?? html.match(/<meta[^>]+content="([^"]{80,})"[^>]+name="description"/i)
  if (desc) return desc[1]
  return ''
}

export async function fetchArticleContent(url: string): Promise<string> {
  const { data } = await axios.get<string>(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    timeout: 12000,
    maxRedirects: 5,
  })

  // Pre-clean HTML before DOM parsing (more reliable than querySelectorAll in linkedom)
  const cleanedHtml = stripNoiseFromHtml(data)

  try {
    const { document } = parseHTML(cleanedHtml)
    const reader = new Readability(document as unknown as Document)
    const article = reader.parse()

    if (article?.textContent) {
      const text = article.textContent.replace(/\s{2,}/g, ' ').trim()
      if (isUsableText(text)) return text.slice(0, 4000)
    }
  } catch { /* fall through */ }

  // Fallback 1: og:description / meta description
  const meta = extractMetaFallback(data)
  if (meta.length > 80) return meta

  // Fallback 2: regex strip — remove all tags, decode entities
  const text = cleanedHtml
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()

  // If even the fallback looks like cookie text, return empty so UI shows proper message
  if (!isUsableText(text)) return ''

  return text.slice(0, 4000)
}
