import React, { useEffect, useState } from 'react'
import type { NewsItem, UserProfile } from '../types'

// Representative tickers for each sector — used to fetch relevant news
const SECTOR_TICKERS: Record<string, string[]> = {
  'Технологии':      ['QQQ', 'NVDA', 'MSFT', 'AAPL'],
  'Финансы':         ['XLF', 'JPM', 'GS', 'BAC'],
  'Металлы':         ['GLD', 'SLV', 'FCX', 'NEM'],
  'Энергетика':      ['XLE', 'CVX', 'XOM', 'SLB'],
  'Здравоохранение': ['XLV', 'JNJ', 'PFE', 'UNH'],
  'Недвижимость':    ['VNQ', 'AMT', 'PLD'],
  'Потребители':     ['XLP', 'WMT', 'PG', 'KO'],
  'Авто':            ['TSLA', 'GM', 'STLA'],
  'Крипто':          ['COIN', 'MSTR', 'IBIT'],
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

interface Props {
  profile: UserProfile | null
  onError?: (err: unknown) => void
}

export default function SectorNews({ profile, onError }: Props) {
  const [news, setNews] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(false)
  const [activeSector, setActiveSector] = useState<string | null>(null)

  // Sectors from user profile, fallback to all if none configured
  const userSectors = profile?.sectors ?? []
  const sectors = userSectors.length > 0
    ? userSectors.filter((s) => s in SECTOR_TICKERS)
    : Object.keys(SECTOR_TICKERS)

  // Set initial sector once sectors are known
  useEffect(() => {
    if (sectors.length > 0 && activeSector === null) {
      setActiveSector(sectors[0])
    }
  }, [sectors.join(',')])

  // Fetch news whenever the active sector changes
  useEffect(() => {
    if (!activeSector) return
    const tickers = SECTOR_TICKERS[activeSector] ?? []
    if (!tickers.length) return

    setLoading(true)
    setNews([])
    window.api.getSectorNews(tickers)
      .then(setNews)
      .catch(onError)
      .finally(() => setLoading(false))
  }, [activeSector])

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <h2 className="font-semibold text-gray-700">Рынки по секторам</h2>
        <p className="text-xs text-gray-400">Без анализа · не тратит токены</p>
      </div>

      {/* Sector selector */}
      <div className="flex gap-2 overflow-x-auto pb-2 shrink-0">
        {sectors.map((s) => (
          <button
            key={s}
            onClick={() => setActiveSector(s)}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all duration-150 ${
              activeSector === s
                ? 'bg-peach-400 text-white border-peach-400'
                : 'bg-white text-gray-500 border-peach-100 hover:border-peach-300 hover:text-gray-700'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* If no sectors in profile */}
      {userSectors.length === 0 && (
        <p className="text-xs text-gray-400 mt-1 mb-1 shrink-0">
          Настрой интересующие секторы в профиле — тут появятся только они
        </p>
      )}

      {/* News list */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 mt-2">
        {loading && (
          <div className="flex items-center justify-center h-32">
            <svg className="animate-spin w-6 h-6 text-peach-300" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        )}

        {!loading && news.length === 0 && activeSector && (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400 gap-2">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect x="4" y="6" width="24" height="20" rx="3" stroke="#ffb899" strokeWidth="1.5"/>
              <path d="M9 11h14M9 16h10M9 21h6" stroke="#ffb899" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <span className="text-sm">Новостей не найдено</span>
          </div>
        )}

        {news.map((item, i) => (
          <article
            key={`${item.ticker}-${i}`}
            className="bg-white border border-peach-100 rounded-xl px-4 py-3 hover:border-peach-200 transition-colors duration-150"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-semibold text-peach-600 bg-peach-50 border border-peach-100 px-2 py-0.5 rounded-lg">
                {item.ticker}
              </span>
              <span className="text-xs text-gray-400">{item.publisher}</span>
              <span className="text-xs text-gray-300 ml-auto shrink-0">{timeAgo(item.publishedAt)}</span>
            </div>

            <p className="text-sm text-gray-800 font-medium leading-snug mb-2">{item.title}</p>

            {item.summary && (
              <p className="text-xs text-gray-500 leading-relaxed mb-2">{item.summary}</p>
            )}

            <button
              onClick={() => window.api.openLink(item.link)}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-peach-500 transition-colors"
            >
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                <path d="M5 2H2a1 1 0 00-1 1v7a1 1 0 001 1h7a1 1 0 001-1V7M7 1h4m0 0v4m0-4L5 7"
                  stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Читать оригинал
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
