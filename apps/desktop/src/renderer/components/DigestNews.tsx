import React, { useEffect, useState, useCallback } from 'react'
import type { DigestItem } from '../types'

function timeAgo(ts: Date | string) {
  const d = new Date(ts)
  const diff = Date.now() - d.getTime()
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  if (h > 23) return `${Math.floor(h / 24)}д назад`
  if (h > 0) return `${h}ч назад`
  return `${m}м назад`
}

const SOURCE_COLORS: Record<string, string> = {
  'Bloomberg':        'bg-blue-50 text-blue-600 border-blue-100',
  '@vestifinance_ru': 'bg-emerald-50 text-emerald-700 border-emerald-100',
}
function sourceColor(source: string) {
  const key = Object.keys(SOURCE_COLORS).find((k) => source.startsWith(k))
  return key ? SOURCE_COLORS[key] : 'bg-peach-50 text-peach-600 border-peach-100'
}

interface Props {
  onError?: (err: unknown) => void
}

export default function DigestNews({ onError }: Props) {
  const [items, setItems] = useState<DigestItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshedAt, setRefreshedAt] = useState<Date | null>(null)
  const [filter, setFilter] = useState<string>('Все')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await window.api.getDigest()
      setItems(data)
      setRefreshedAt(new Date())
    } catch (err) {
      onError?.(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [])

  // Available sources for filter
  const sources = ['Все', ...Array.from(new Set(items.map((i) => {
    if (i.source.startsWith('Bloomberg')) return 'Bloomberg'
    if (i.source.startsWith('@vestifinance')) return '@vestifinance_ru'
    return 'Yahoo Finance'
  })))]

  const filtered = filter === 'Все' ? items : items.filter((i) => i.source.startsWith(
    filter === '@vestifinance_ru' ? '@vestifinance' : filter
  ))

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div>
          <h2 className="font-semibold text-gray-700">Дайджест</h2>
          <p className="text-xs text-gray-400">Bloomberg · @vestifinance_ru · Yahoo Finance</p>
        </div>
        <div className="flex items-center gap-2">
          {refreshedAt && (
            <span className="text-xs text-gray-400">{timeAgo(refreshedAt)}</span>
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

      {/* Source filter chips */}
      {!loading && items.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2 shrink-0">
          {sources.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`shrink-0 px-3 py-1 rounded-xl text-xs font-medium border transition-all duration-150 ${
                filter === s
                  ? 'bg-peach-400 text-white border-peach-400'
                  : 'bg-white text-gray-500 border-peach-100 hover:border-peach-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 mt-2">
        {loading && (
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
            <span className="text-sm">Новостей нет</span>
          </div>
        )}

        {filtered.map((item, i) => (
          <article
            key={i}
            className="bg-white border border-peach-100 rounded-xl px-4 py-3.5 hover:border-peach-200 transition-colors duration-150"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${sourceColor(item.source)}`}>
                {item.source}
              </span>
              <span className="text-xs text-gray-300 ml-auto shrink-0">{timeAgo(item.pubDate)}</span>
            </div>

            <p className="text-sm text-gray-800 font-medium leading-snug mb-2">{item.title}</p>

            {item.description && (
              <p className="text-xs text-gray-500 leading-relaxed mb-2.5">{item.description}</p>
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
