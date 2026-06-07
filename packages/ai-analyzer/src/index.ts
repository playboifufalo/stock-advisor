import Anthropic from '@anthropic-ai/sdk'
import type { Quote, NewsItem } from '@stock-advisor/data-fetcher'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface Purchase {
  id: string
  date: string
  amount: number
  shares?: number
  priceAtPurchase?: number
}

export interface Holding {
  ticker: string
  purchases: Purchase[]
}

export interface Portfolio {
  holdings: Holding[]
  quotes: Quote[]
  news: NewsItem[]
  horizon: string
  riskProfile: string
  sectors?: string[]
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
- Опирайся на предоставленные новости — если новость важная, объясни почему
- Если новостей нет — скажи об этом честно
- Отвечай на русском языке
- Первая строка — краткое резюме (1-2 предложения). Далее — конкретные пункты по каждой позиции.`

export interface ArticleSummary {
  brief: string
  points: string[]
  impact: string
}

export interface DeepAnalysisReport {
  title: string
  sections: { heading: string; body: string }[]
  conclusion: string
  timestamp: Date
}

export async function summarizeNewsItem(
  title: string,
  content: string,
  ticker: string
): Promise<ArticleSummary> {
  const hasContent = content.trim().length > 100

  const msg = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 400,
    messages: [
      {
        role: 'user',
        content: `Новость по акции ${ticker}:
Заголовок: "${title}"
${hasContent ? `\nТекст статьи:\n${content}` : ''}

Ответь строго в формате JSON (без markdown-обёртки):
{
  "brief": "одно предложение — о чём новость",
  "points": ["факт 1", "факт 2", "факт 3"],
  "impact": "одно предложение — как это влияет на акцию ${ticker}"
}

Отвечай на русском.`
      }
    ]
  })

  const raw = msg.content[0].type === 'text' ? msg.content[0].text.trim() : '{}'

  try {
    // Strip possible ```json ... ``` wrapper
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    return JSON.parse(json) as ArticleSummary
  } catch {
    return {
      brief: raw.slice(0, 200),
      points: [],
      impact: ''
    }
  }
}

export async function analyzePortfolio(portfolio: Portfolio): Promise<AnalysisReport> {
  const holdingsText = portfolio.holdings
    .map((h) => {
      const quote = portfolio.quotes.find((q) => q.ticker === h.ticker)
      const totalInvested = h.purchases.reduce((s, p) => s + p.amount, 0)
      const totalShares = h.purchases.every((p) => p.shares != null)
        ? h.purchases.reduce((s, p) => s + (p.shares ?? 0), 0)
        : null
      const currentValue = totalShares && quote ? totalShares * quote.price : null
      const pnl = currentValue != null ? (((currentValue - totalInvested) / totalInvested) * 100).toFixed(1) : null
      const avgPrice = totalShares ? (totalInvested / totalShares).toFixed(2) : null

      const purchases = h.purchases
        .map((p) => `  • ${p.date}: $${p.amount}${p.shares ? ` (${p.shares} акц. по $${p.priceAtPurchase?.toFixed(2)})` : ''}`)
        .join('\n')

      return [
        `${h.ticker}:`,
        `  Покупки:\n${purchases}`,
        `  Всего вложено: $${totalInvested.toFixed(2)}`,
        avgPrice ? `  Средняя цена покупки: $${avgPrice}` : '',
        quote ? `  Текущая цена: $${quote.price.toFixed(2)} (${quote.change >= 0 ? '+' : ''}${quote.change.toFixed(2)}% за день)` : '',
        currentValue ? `  Текущая стоимость: $${currentValue.toFixed(2)}` : '',
        pnl ? `  P&L: ${parseFloat(pnl) >= 0 ? '+' : ''}${pnl}%` : ''
      ].filter(Boolean).join('\n')
    })
    .join('\n\n')

  const newsText =
    portfolio.news.length > 0
      ? portfolio.news
          .map((n) => {
            const age = Math.round((Date.now() - n.publishedAt.getTime()) / 3600000)
            return `[${n.ticker}] ${n.title} (${n.publisher}, ${age}ч назад)`
          })
          .join('\n')
      : 'Свежих новостей не найдено.'

  const msg = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1200,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Горизонт: ${portfolio.horizon}. Риск-профиль: ${portfolio.riskProfile}.${portfolio.sectors?.length ? `\nИнтересующие секторы: ${portfolio.sectors.join(', ')}.` : ''}

Мой портфель:
${holdingsText}

Свежие новости по позициям:
${newsText}

Дай краткий анализ: что важного случилось, как это влияет на мои позиции и что делать?`
      }
    ]
  })

  const text = msg.content[0].type === 'text' ? msg.content[0].text : ''
  const lines = text.split('\n').filter(Boolean)

  return {
    summary: lines[0] ?? text,
    recommendations: lines.slice(1),
    timestamp: new Date()
  }
}

export async function deepAnalyze(
  portfolio: Omit<Portfolio, 'news'>,
  question: string
): Promise<DeepAnalysisReport> {
  const holdingsText = portfolio.holdings
    .map((h) => {
      const quote = portfolio.quotes.find((q) => q.ticker === h.ticker)
      const totalInvested = h.purchases.reduce((s, p) => s + p.amount, 0)
      const totalShares = h.purchases.every((p) => p.shares != null)
        ? h.purchases.reduce((s, p) => s + (p.shares ?? 0), 0)
        : null
      const currentValue = totalShares && quote ? totalShares * quote.price : null
      return (
        `${h.ticker}: вложено $${totalInvested.toFixed(2)}` +
        (totalShares ? `, ${totalShares.toFixed(4)} акций` : '') +
        (quote ? `, цена $${quote.price.toFixed(2)} (${quote.change >= 0 ? '+' : ''}${quote.change.toFixed(2)}%)` : '') +
        (currentValue ? `, стоимость $${currentValue.toFixed(2)}` : '')
      )
    })
    .join('\n')

  const msg = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2000,
    system: `Ты опытный инвестиционный аналитик. Давай развёрнутый, конкретный анализ с цифрами и обоснованием.
Не делай общих фраз — каждый совет должен быть привязан к конкретным позициям из портфеля.
Отвечай на русском. Структурируй ответ в JSON.`,
    messages: [
      {
        role: 'user',
        content: `Портфель (горизонт: ${portfolio.horizon}, риск: ${portfolio.riskProfile}):
${holdingsText}

Вопрос: ${question}

Ответь строго в JSON (без markdown-обёртки):
{
  "title": "заголовок анализа",
  "sections": [
    { "heading": "название раздела", "body": "развёрнутый текст раздела" }
  ],
  "conclusion": "итоговый вывод с конкретными действиями"
}`
      }
    ]
  })

  const raw = msg.content[0].type === 'text' ? msg.content[0].text.trim() : '{}'

  try {
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    const parsed = JSON.parse(json) as Omit<DeepAnalysisReport, 'timestamp'>
    return { ...parsed, timestamp: new Date() }
  } catch {
    return {
      title: question,
      sections: [{ heading: 'Анализ', body: raw }],
      conclusion: '',
      timestamp: new Date()
    }
  }
}
