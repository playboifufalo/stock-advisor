import axios from 'axios'
import { parseHTML } from 'linkedom'
import { Readability } from '@mozilla/readability'

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
}

// ── Quotes ────────────────────────────────────────────────────────────────────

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
      .map((t: number, i: number) => ({ date: new Date(t * 1000), close: closes[i] }))
      .filter((p: { date: Date; close: number | null }) => p.close != null) as { date: Date; close: number }[]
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

// ── Portfolio news ─────────────────────────────────────────────────────────────

export interface NewsItem {
  ticker: string
  title: string
  publisher: string
  link: string
  publishedAt: Date
  summary?: string
}

export async function fetchNews(ticker: string, count = 5): Promise<NewsItem[]> {
  try {
    const { data } = await axios.get('https://query1.finance.yahoo.com/v1/finance/search', {
      params: { q: ticker, newsCount: count, enableCb: false, enableNavLinks: false },
      headers: YF_HEADERS
    })
    return (data.news ?? []).slice(0, count).map((n: {
      title: string; publisher: string; link: string; providerPublishTime: number; summary?: string
    }) => ({
      ticker,
      title: n.title,
      publisher: n.publisher,
      link: n.link,
      publishedAt: new Date(n.providerPublishTime * 1000),
      summary: n.summary
    }))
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

// ── Article extraction ────────────────────────────────────────────────────────

// CSS selectors for article body on known financial sites
// Tried in order; first match with enough text wins
const SITE_SELECTORS: Record<string, string[]> = {
  'reuters.com':        ['[data-testid="ArticleBody"]', '.article-body__content', 'article'],
  'apnews.com':         ['.RichTextStoryBody', 'div.Article', 'article'],
  'investing.com':      ['#article-text', '.articlePage', '.articleText'],
  'marketwatch.com':    ['.article__body', '.full-story'],
  'motleyfool.com':     ['.article-body', 'article'],
  'businessinsider.com':['div.content-lock-content', '.post-content', 'article'],
  'fortune.com':        ['section.article-body', 'article'],
  'yahoo.com':          ['.caas-body'],
  'finance.yahoo.com':  ['.caas-body'],
  'cnbc.com':           ['.ArticleBody-articleBody', '.article-body'],
  'ft.com':             ['.article__content-body', 'article'],
  'wsj.com':            ['section.article-content', '[class*="article-content"]'],
}

function getSiteSelectors(url: string): string[] {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    for (const [domain, sels] of Object.entries(SITE_SELECTORS)) {
      if (host.endsWith(domain)) return sels
    }
  } catch { /* ignore */ }
  return []
}

const NOISE_WORDS = /\b(cookie|cookies|consent|gdpr|accept all|privacy policy|we use|персональн|subscription required|subscribe to read|sign in to read)\b/gi

function isUsableText(text: string): boolean {
  if (text.length < 200) return false
  const words = text.split(/\s+/).length
  const hits = (text.match(NOISE_WORDS) ?? []).length
  return hits / words < 0.04
}

function stripScripts(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|iframe)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*(id|class)="[^"]*(?:cookie|consent|gdpr|popup|modal|overlay|paywall|subscribe|dialog)[^"]*"[^>]*>/gi, '<div>')
}

function metaDescription(html: string): string {
  const og = html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]{80,})"/i)
    ?? html.match(/<meta[^>]+content="([^"]{80,})"[^>]+property="og:description"/i)
  if (og) return og[1]
  const desc = html.match(/<meta[^>]+name="description"[^>]+content="([^"]{80,})"/i)
    ?? html.match(/<meta[^>]+content="([^"]{80,})"[^>]+name="description"/i)
  return desc?.[1] ?? ''
}

function extractWithSelectors(html: string, selectors: string[]): string {
  try {
    const { document } = parseHTML(html)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const doc = document as any
    for (const sel of selectors) {
      try {
        const el = doc.querySelector(sel)
        if (el) {
          const text = (el.textContent as string).replace(/\s{2,}/g, ' ').trim()
          if (isUsableText(text)) return text.slice(0, 5000)
        }
      } catch { /* unsupported selector */ }
    }
  } catch { /* parse error */ }
  return ''
}

export async function fetchArticleContent(url: string): Promise<string> {
  // Attempt 1: standard fetch with browser UA
  const fetchHtml = async (referer?: string) => {
    const { data } = await axios.get<string>(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(referer ? { 'Referer': referer } : {}),
      },
      timeout: 12000,
      maxRedirects: 5,
    })
    return data as string
  }

  let html = ''
  try { html = await fetchHtml() } catch { return '' }

  const cleanHtml = stripScripts(html)
  const siteSelectors = getSiteSelectors(url)

  // Strategy 1: site-specific CSS selectors (most reliable for known sites)
  if (siteSelectors.length) {
    const text = extractWithSelectors(cleanHtml, siteSelectors)
    if (text) return text
  }

  // Strategy 2: Readability on cleaned HTML
  try {
    const { document } = parseHTML(cleanHtml)
    const article = new Readability(document as unknown as Document).parse()
    if (article?.textContent) {
      const text = article.textContent.replace(/\s{2,}/g, ' ').trim()
      if (isUsableText(text)) return text.slice(0, 5000)
    }
  } catch { /* fall through */ }

  // Strategy 3: retry with Google referrer (helps with some soft-paywalls)
  try {
    const html2 = await fetchHtml('https://www.google.com/')
    const clean2 = stripScripts(html2)

    if (siteSelectors.length) {
      const text = extractWithSelectors(clean2, siteSelectors)
      if (text) return text
    }

    const { document } = parseHTML(clean2)
    const article = new Readability(document as unknown as Document).parse()
    if (article?.textContent) {
      const text = article.textContent.replace(/\s{2,}/g, ' ').trim()
      if (isUsableText(text)) return text.slice(0, 5000)
    }
  } catch { /* fall through */ }

  // Strategy 4: meta description as last useful content
  const meta = metaDescription(html)
  if (meta.length > 80) return meta

  return ''
}

// ── Daily digest ──────────────────────────────────────────────────────────────

export interface DigestItem {
  title: string
  link: string
  description: string
  pubDate: Date
  source: string
}

/** Parse standard RSS/Atom XML into DigestItem[] */
function parseRSS(xml: string, sourceName: string): DigestItem[] {
  const items: DigestItem[] = []
  const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/g
  let m
  while ((m = itemRegex.exec(xml)) !== null) {
    const block = m[1]
    const get = (tag: string) => {
      const r = block.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i'))
      return r?.[1]?.trim() ?? ''
    }
    const title = get('title').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#\d+;/g, '')
    const link  = (get('link') || block.match(/<link[^>]*\/?>\s*([^\s<]+)/i)?.[1]?.trim()) ?? ''
    const desc  = get('description')
      .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s{2,}/g, ' ').trim()
    const dateStr = get('pubDate') || get('dc:date') || get('published')
    if (!title || !link) continue
    items.push({
      title,
      link,
      description: desc.slice(0, 400),
      pubDate: dateStr ? new Date(dateStr) : new Date(),
      source: sourceName
    })
  }
  return items.slice(0, 20)
}

/** Scrape public Telegram channel web view */
async function fetchTelegram(channel: string): Promise<DigestItem[]> {
  const url = `https://t.me/s/${channel}`
  const { data } = await axios.get<string>(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
    },
    timeout: 10000,
  })

  const items: DigestItem[] = []
  // Extract message blocks
  const msgRegex = /<div class="tgme_widget_message_wrap[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/g
  let match
  while ((match = msgRegex.exec(data)) !== null) {
    const block = match[1]

    // Message text
    const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)
    if (!textMatch) continue
    const rawText = textMatch[1]
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&#\d+;/g, '').trim()

    if (rawText.length < 20) continue

    // Message link
    const linkMatch = block.match(/href="(https:\/\/t\.me\/[^"]+)"/)
    const link = linkMatch?.[1] ?? url

    // Date
    const dateMatch = block.match(/<time[^>]+datetime="([^"]+)"/)
    const pubDate = dateMatch ? new Date(dateMatch[1]) : new Date()

    // First line as title, rest as description
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean)
    const title = lines[0].slice(0, 120)
    const description = lines.slice(1).join(' ').slice(0, 400)

    items.push({ title, link, description, pubDate, source: '@vestifinance_ru' })
  }

  return items.reverse().slice(0, 20) // newest first
}

/** Fetch top financial news from Yahoo Finance trending */
async function fetchYahooTopNews(): Promise<DigestItem[]> {
  try {
    const { data } = await axios.get('https://query1.finance.yahoo.com/v1/finance/trending/US', {
      params: { count: 10, useQuotes: true },
      headers: YF_HEADERS,
      timeout: 8000,
    })
    const tickers: string[] = (data?.finance?.result?.[0]?.quotes ?? [])
      .slice(0, 5).map((q: { symbol: string }) => q.symbol)
    if (!tickers.length) return []

    const newsRaw = await fetchPortfolioNews(tickers, 3)
    return newsRaw.map((n) => ({
      title: n.title,
      link: n.link,
      description: n.summary ?? '',
      pubDate: n.publishedAt,
      source: `Yahoo · ${n.publisher}`,
    }))
  } catch {
    return []
  }
}

/** Main digest: Bloomberg RSS + Telegram @vestifinance_ru + Yahoo trending */
export async function fetchDigestNews(): Promise<DigestItem[]> {
  const [bloomberg, telegram, yahoo] = await Promise.allSettled([
    axios.get<string>('https://feeds.bloomberg.com/markets/news.rss', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)', Accept: 'application/rss+xml, text/xml' },
      timeout: 10000,
    }).then((r) => parseRSS(r.data, 'Bloomberg')),

    fetchTelegram('vestifinance_ru'),

    fetchYahooTopNews(),
  ])

  const all: DigestItem[] = [
    ...(bloomberg.status === 'fulfilled' ? bloomberg.value : []),
    ...(telegram.status  === 'fulfilled' ? telegram.value  : []),
    ...(yahoo.status     === 'fulfilled' ? yahoo.value     : []),
  ]

  // Deduplicate by title similarity (same first 60 chars)
  const seen = new Set<string>()
  return all
    .filter((item) => {
      const key = item.title.slice(0, 60).toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())
    .slice(0, 40)
}
