import React, { useEffect, useState } from 'react'
import type { NewsItem, ArticleSummary } from '../types'

interface Props {
  filterTicker?: string | null
  onError?: (err: unknown) => void
}

function timeAgo(ts: Date | string) {
  const d = new Date(ts)
  const diff = Date.now() - d.getTime()
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  if (h > 23) return `${Math.floor(h / 24)}д назад`
  if (h > 0) return `${h}ч назад`
  return `${m}м назад`
}

const TICKER_COLORS: Record<string, string> = {
  AAPL:  'bg-blue-50   text-blue-600   border-blue-100',
  MSFT:  'bg-purple-50 text-purple-600 border-purple-100',
  ASML:  'bg-emerald-50 text-emerald-600 border-emerald-100',
  GOOGL: 'bg-yellow-50 text-yellow-600 border-yellow-100',
  AMZN:  'bg-orange-50 text-orange-600 border-orange-100',
  TSLA:  'bg-red-50    text-red-600    border-red-100',
  NVDA:  'bg-green-50  text-green-600  border-green-100',
}
function tickerColor(ticker: string) {
  return TICKER_COLORS[ticker] ?? 'bg-peach-50 text-peach-600 border-peach-100'
}

// ── full article display ──────────────────────────────────────────────────────
function ExpandedArticle({
  summary,
  articleText,
  link
}: {
  summary: ArticleSummary
  articleText: string
  link: string
}) {
  const [showFull, setShowFull] = useState(false)

  const paragraphs = articleText
    .split(/\n{2,}|\.\s{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 40)

  const preview = paragraphs.slice(0, 4)
  const rest = paragraphs.slice(4)

  return (
    <div className="pt-3 space-y-3">
      {/* AI Summary */}
      <p className="text-sm text-gray-700 leading-relaxed">{summary.brief}</p>

      {summary.points.length > 0 && (
        <ul className="space-y-1.5">
          {summary.points.map((p, i) => (
            <li key={i} className="flex gap-2 text-sm text-gray-600 leading-snug">
              <span className="w-1.5 h-1.5 rounded-full bg-peach-300 mt-1.5 shrink-0" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}

      {summary.impact && (
        <div className="flex gap-2 bg-peach-50 border border-peach-100 rounded-xl px-3 py-2.5">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0 mt-0.5">
            <path d="M2 10L5.5 6l2.5 2.5L12 3" stroke="#ff7048" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <p className="text-xs text-peach-800 leading-relaxed">{summary.impact}</p>
        </div>
      )}

      {/* Full article text */}
      {paragraphs.length > 0 && (
        <div className="border-t border-peach-50 pt-3">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Полная статья</p>
          <div className="space-y-2">
            {preview.map((p, i) => (
              <p key={i} className="text-xs text-gray-600 leading-relaxed">{p}</p>
            ))}
            {!showFull && rest.length > 0 && (
              <button
                onClick={() => setShowFull(true)}
                className="text-xs text-peach-500 hover:text-peach-700 font-medium transition-colors"
              >
                Показать ещё {rest.length} абзац{rest.length === 1 ? '' : rest.length < 5 ? 'а' : 'ев'} ↓
              </button>
            )}
            {showFull && rest.map((p, i) => (
              <p key={i} className="text-xs text-gray-600 leading-relaxed">{p}</p>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => window.api.openLink(link)}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-peach-500 transition-colors"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M5 2H2a1 1 0 00-1 1v7a1 1 0 001 1h7a1 1 0 001-1V7M7 1h4m0 0v4m0-4L5 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        Открыть оригинал
      </button>
    </div>
  )
}

// ── article-only view (no AI) ─────────────────────────────────────────────────
function ArticleView({
  text,
  fallbackSummary,
  link,
  onAnalyze,
  analyzing
}: {
  text: string
  fallbackSummary?: string
  link: string
  onAnalyze: () => void
  analyzing: boolean
}) {
  const [showFull, setShowFull] = useState(false)

  const paragraphs = text
    .split(/\n{2,}|\.\s{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 40)

  const preview = paragraphs.slice(0, 5)
  const rest = paragraphs.slice(5)

  const hasText = paragraphs.length > 0

  return (
    <div className="pt-3 space-y-3">
      {hasText ? (
        <div className="space-y-2">
          {preview.map((p, i) => (
            <p key={i} className="text-xs text-gray-600 leading-relaxed">{p}</p>
          ))}
          {!showFull && rest.length > 0 && (
            <button
              onClick={() => setShowFull(true)}
              className="text-xs text-peach-500 hover:text-peach-700 font-medium transition-colors"
            >
              Показать ещё {rest.length} абзац{rest.length === 1 ? '' : rest.length < 5 ? 'а' : 'ев'} ↓
            </button>
          )}
          {showFull && rest.map((p, i) => (
            <p key={i} className="text-xs text-gray-600 leading-relaxed">{p}</p>
          ))}
        </div>
      ) : fallbackSummary ? (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Краткое описание</p>
          <p className="text-xs text-gray-600 leading-relaxed">{fallbackSummary}</p>
          <p className="text-xs text-gray-300 italic">Полный текст статьи недоступен — сайт закрыт или требует авторизации</p>
        </div>
      ) : (
        <p className="text-xs text-gray-400 italic">Текст статьи недоступен — сайт закрыт или требует авторизации.</p>
      )}

      <div className="flex items-center gap-3 pt-1 border-t border-peach-50">
        <button
          onClick={onAnalyze}
          disabled={analyzing}
          className="flex items-center gap-1.5 text-xs font-medium text-peach-600 hover:text-peach-800 disabled:opacity-50 transition-colors"
        >
          {analyzing ? (
            <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
              <path d="M7 1v2M7 11v2M1 7h2M11 7h2M3.22 3.22l1.41 1.41M9.37 9.37l1.41 1.41M3.22 10.78l1.41-1.41M9.37 4.63l1.41-1.41"
                stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          )}
          {analyzing ? 'Анализирую…' : 'Разобрать с AI'}
        </button>

        <button
          onClick={() => window.api.openLink(link)}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-peach-500 transition-colors ml-auto"
        >
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
            <path d="M5 2H2a1 1 0 00-1 1v7a1 1 0 001 1h7a1 1 0 001-1V7M7 1h4m0 0v4m0-4L5 7"
              stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Оригинал
        </button>
      </div>
    </div>
  )
}

// ── per-card state ────────────────────────────────────────────────────────────
type CardState =
  | { status: 'idle' }
  | { status: 'loading-article' }
  | { status: 'article'; articleText: string; fallbackSummary?: string }
  | { status: 'analyzing'; articleText: string; fallbackSummary?: string }
  | { status: 'done'; summary: ArticleSummary; articleText: string }
  | { status: 'error'; message: string }

function NewsCard({
  item,
  onError
}: {
  item: NewsItem
  onError?: (err: unknown) => void
}) {
  const [open, setOpen] = useState(false)
  const [card, setCard] = useState<CardState>({ status: 'idle' })

  // Step 1: open card → fetch article text only (no AI, no tokens)
  const expand = async () => {
    if (!open) {
      setOpen(true)
      if (card.status === 'idle') {
        setCard({ status: 'loading-article' })
        try {
          const articleText = await window.api.fetchArticle(item.link)
          setCard({ status: 'article', articleText, fallbackSummary: item.summary })
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          setCard({ status: 'error', message: msg })
          onError?.(err)
        }
      }
    } else {
      setOpen(false)
    }
  }

  // Step 2: user explicitly requests AI analysis
  const analyze = async () => {
    const articleText = card.status === 'article' || card.status === 'analyzing' ? card.articleText : ''
    const fallbackSummary = card.status === 'article' || card.status === 'analyzing' ? card.fallbackSummary : undefined
    setCard({ status: 'analyzing', articleText, fallbackSummary })
    try {
      const result = await window.api.summarizeArticle(item.link, item.title, item.ticker)
      setCard({ status: 'done', summary: result.summary, articleText: result.articleText || articleText })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setCard({ status: 'error', message: msg })
      onError?.(err)
    }
  }

  return (
    <article className="bg-white border border-peach-100 rounded-xl overflow-hidden hover:border-peach-200 transition-colors duration-150">
      {/* Header row — always visible, clickable */}
      <button
        className="w-full text-left px-4 py-3.5 flex items-start gap-3 group"
        onClick={expand}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${tickerColor(item.ticker)}`}>
              {item.ticker}
            </span>
            <span className="text-xs text-gray-400">{item.publisher}</span>
            <span className="text-xs text-gray-300 ml-auto shrink-0">{timeAgo(item.publishedAt)}</span>
          </div>
          <p className={`text-sm font-medium leading-snug transition-colors ${open ? 'text-peach-700' : 'text-gray-800 group-hover:text-peach-700'}`}>
            {item.title}
          </p>
        </div>

        {/* Chevron */}
        <svg
          className={`w-4 h-4 text-gray-300 shrink-0 mt-1 transition-transform duration-200 ${open ? 'rotate-180 text-peach-400' : ''}`}
          fill="none" viewBox="0 0 24 24"
        >
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>

      {/* Expanded body */}
      {open && (
        <div className="border-t border-peach-50 px-4 pb-4">
          {card.status === 'loading-article' && (
            <div className="flex items-center gap-2 py-4 text-gray-400 text-sm">
              <svg className="animate-spin w-4 h-4 text-peach-300 shrink-0" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Загружаю статью…
            </div>
          )}

          {card.status === 'error' && (
            <p className="py-3 text-sm text-red-500">{card.message}</p>
          )}

          {(card.status === 'article' || card.status === 'analyzing') && (
            <ArticleView
              text={card.articleText}
              fallbackSummary={card.fallbackSummary}
              link={item.link}
              onAnalyze={analyze}
              analyzing={card.status === 'analyzing'}
            />
          )}

          {card.status === 'done' && (
            <ExpandedArticle
              summary={card.summary}
              articleText={card.articleText}
              link={item.link}
            />
          )}
        </div>
      )}
    </article>
  )
}

// ── main component ────────────────────────────────────────────────────────────
export default function StockNews({ filterTicker, onError }: Props) {
  const [news, setNews] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshedAt, setRefreshedAt] = useState<Date | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const items = await window.api.getNews()
      setNews(items)
      setRefreshedAt(new Date())
    } catch (err) {
      onError?.(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = filterTicker ? news.filter((n) => n.ticker === filterTicker) : news

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <h2 className="font-semibold text-gray-700">
          {filterTicker ? `Новости · ${filterTicker}` : 'Все новости'}
        </h2>
        <div className="flex items-center gap-2">
          {refreshedAt && (
            <span className="text-xs text-gray-400">обновлено {timeAgo(refreshedAt)}</span>
          )}
          <button
            onClick={load}
            disabled={loading}
            className="btn-secondary text-xs flex items-center gap-1.5 py-1.5"
          >
            <svg className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} viewBox="0 0 16 16" fill="none">
              <path d="M13.65 2.35A8 8 0 1014 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <path d="M14 2v4h-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Обновить
          </button>
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-3 shrink-0">
        Нажми на новость — статья откроется бесплатно. Кнопка «Разобрать с AI» подключает Claude.
      </p>

      {/* List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {loading && news.length === 0 && (
          <div className="flex items-center justify-center h-32">
            <svg className="animate-spin w-6 h-6 text-peach-300" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400 gap-2">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect x="4" y="6" width="24" height="20" rx="3" stroke="#ffb899" strokeWidth="1.5"/>
              <path d="M9 11h14M9 16h10M9 21h6" stroke="#ffb899" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <span className="text-sm">Новостей не найдено</span>
          </div>
        )}

        {filtered.map((item, i) => (
          <NewsCard key={`${item.ticker}-${i}`} item={item} onError={onError} />
        ))}
      </div>
    </div>
  )
}
