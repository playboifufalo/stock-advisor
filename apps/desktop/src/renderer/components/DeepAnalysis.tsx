import React, { useEffect, useState } from 'react'
import type { DeepAnalysisReport } from '../types'

interface Props {
  onError: (err: unknown) => void
}

// ── helpers ───────────────────────────────────────────────────────────────────

const PRESETS = [
  { emoji: '📅', label: '3 месяца',      q: 'Что делать с портфелем в перспективе 3 месяцев? Конкретные действия по каждой позиции.' },
  { emoji: '📆', label: 'До конца года', q: 'Прогноз и рекомендации по портфелю до конца года. Учти макроэкономику и сектора.' },
  { emoji: '🎯', label: '3–5 лет',       q: 'Каждую позицию на горизонте 3–5 лет: потенциал роста, риски, держать/докупить/продать.' },
  { emoji: '🛒', label: 'Докупить?',     q: 'Какие позиции стоит докупить прямо сейчас и почему? Что выглядит недооценённым?' },
  { emoji: '⚠️', label: 'Риски',        q: 'Риски портфеля: концентрация, секторальный перекос, валютный риск, корреляция.' },
  { emoji: '📉', label: 'Рынок −20%',   q: 'Что будет при падении рынка на 20%? Какие позиции пострадают и что делать?' },
  { emoji: '🔄', label: 'Ребаланс',     q: 'Нужна ли ребалансировка? Предложи конкретное распределение с обоснованием.' },
  { emoji: '💰', label: 'Доходность',   q: 'Какой доход генерирует портфель? Как увеличить дивидендную составляющую?' },
]

// Section accent colours (cycling)
const SECTION_ACCENTS = [
  'border-peach-400 bg-peach-50',
  'border-blue-300 bg-blue-50',
  'border-emerald-300 bg-emerald-50',
  'border-purple-300 bg-purple-50',
  'border-amber-300 bg-amber-50',
  'border-rose-300 bg-rose-50',
]

function formatDt(ts: Date | string) {
  const d = new Date(ts)
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// Render body text: detect bullet lines, bold **...**
function RichBody({ text }: { text: string }) {
  const lines = text.split('\n').filter(Boolean)
  const elements: React.ReactNode[] = []
  let listItems: string[] = []

  const flushList = () => {
    if (!listItems.length) return
    elements.push(
      <ul key={`list-${elements.length}`} className="space-y-1.5 my-2">
        {listItems.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-gray-600 leading-relaxed">
            <span className="w-1.5 h-1.5 rounded-full bg-peach-400 mt-2 shrink-0" />
            <span>{renderInline(item)}</span>
          </li>
        ))}
      </ul>
    )
    listItems = []
  }

  lines.forEach((line, i) => {
    const isBullet = /^[-•*]\s+/.test(line) || /^\d+[.)]\s+/.test(line)
    if (isBullet) {
      listItems.push(line.replace(/^[-•*]\s+/, '').replace(/^\d+[.)]\s+/, ''))
    } else {
      flushList()
      elements.push(
        <p key={i} className="text-sm text-gray-600 leading-relaxed">{renderInline(line)}</p>
      )
    }
  })
  flushList()

  return <div className="space-y-1">{elements}</div>
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/)
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**')
      ? <strong key={i} className="font-semibold text-gray-800">{p.slice(2, -2)}</strong>
      : p
  )
}

// ── single report view ────────────────────────────────────────────────────────
function ReportView({ report }: { report: DeepAnalysisReport }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3 pb-1">
        <h3 className="font-semibold text-gray-900 text-base leading-snug">{report.title}</h3>
        <span className="text-xs text-gray-400 shrink-0 mt-0.5">{formatDt(report.timestamp)}</span>
      </div>

      {report.sections.map((s, i) => {
        const accent = SECTION_ACCENTS[i % SECTION_ACCENTS.length]
        return (
          <div key={i} className={`rounded-xl border-l-4 bg-white shadow-sm overflow-hidden ${accent.split(' ')[0]}`}>
            <div className={`px-4 py-2 ${accent.split(' ')[1]}`}>
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {s.heading}
              </span>
            </div>
            <div className="px-4 py-3">
              <RichBody text={s.body} />
            </div>
          </div>
        )
      })}

      {report.conclusion && (
        <div className="rounded-xl bg-gradient-to-br from-peach-100 to-peach-50 border border-peach-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-5 h-5 rounded-full bg-peach-400 flex items-center justify-center shrink-0">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M1 7L3.5 4l2 2L9 2" stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-xs font-bold text-peach-700 uppercase tracking-wider">Итоговый вывод</span>
          </div>
          <RichBody text={report.conclusion} />
        </div>
      )}
    </div>
  )
}

// ── history list ──────────────────────────────────────────────────────────────
function HistoryTab({ onSelect }: { onSelect: (r: DeepAnalysisReport) => void }) {
  const [history, setHistory] = useState<DeepAnalysisReport[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(null)

  useEffect(() => {
    window.api.getDeepHistory()
      .then(setHistory)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <svg className="animate-spin w-5 h-5 text-peach-300" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
      </div>
    )
  }

  if (!history.length) {
    return (
      <div className="flex flex-col items-center justify-center h-32 gap-2 text-gray-400">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="13" stroke="#ffb899" strokeWidth="1.5"/>
          <path d="M16 10v6l4 2" stroke="#ffb899" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <span className="text-sm">История анализов пуста</span>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {history.map((r, i) => (
        <div key={i} className="bg-white border border-peach-100 rounded-xl overflow-hidden">
          <button
            className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-peach-50 transition-colors"
            onClick={() => setExpanded(expanded === i ? null : i)}
          >
            <div className="w-8 h-8 rounded-lg bg-peach-100 flex items-center justify-center shrink-0 mt-0.5">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="2" y="2" width="10" height="10" rx="2" stroke="#ff7048" strokeWidth="1.3"/>
                <path d="M4.5 7h5M4.5 5h5M4.5 9h3" stroke="#ff7048" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 line-clamp-1">{r.title}</p>
              <p className="text-xs text-gray-400 mt-0.5">{formatDt(r.timestamp)}</p>
            </div>
            <svg
              className={`w-4 h-4 text-gray-300 shrink-0 mt-1 transition-transform ${expanded === i ? 'rotate-180' : ''}`}
              fill="none" viewBox="0 0 24 24"
            >
              <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {expanded === i && (
            <div className="border-t border-peach-50 px-4 pb-4 pt-3">
              <ReportView report={r} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── main component ────────────────────────────────────────────────────────────
export default function DeepAnalysis({ onError }: Props) {
  const [tab, setTab] = useState<'ask' | 'history'>('ask')
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<DeepAnalysisReport | null>(null)
  const [custom, setCustom] = useState('')
  const [activePreset, setActivePreset] = useState<string | null>(null)

  const run = async (question: string, label?: string) => {
    setLoading(true)
    setActivePreset(label ?? null)
    setReport(null)
    try {
      const data = await window.api.deepAnalyze(question)
      setReport(data)
    } catch (err) {
      onError(err)
    } finally {
      setLoading(false)
      setActivePreset(null)
    }
  }

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Tabs */}
      <div className="flex gap-1 mb-3 shrink-0">
        {(['ask', 'history'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === t ? 'bg-peach-100 text-peach-700' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            {t === 'ask' ? '✦ Задать вопрос' : '🕐 История'}
          </button>
        ))}
      </div>

      {tab === 'history' ? (
        <div className="flex-1 overflow-y-auto min-h-0 pr-1">
          <HistoryTab onSelect={setReport} />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 gap-3">
          {/* Presets */}
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {PRESETS.map(({ emoji, label, q }) => (
              <button
                key={label}
                onClick={() => run(q, label)}
                disabled={loading}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition-all duration-150 ${
                  activePreset === label
                    ? 'bg-peach-400 text-white border-peach-400'
                    : 'bg-white text-gray-600 border-peach-100 hover:border-peach-300 hover:text-peach-700 disabled:opacity-40'
                }`}
              >
                <span>{emoji}</span>
                <span>{label}</span>
                {activePreset === label && (
                  <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                )}
              </button>
            ))}
          </div>

          {/* Custom input */}
          <div className="flex gap-2 shrink-0">
            <input
              type="text"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && custom.trim() && run(custom.trim())}
              placeholder="Свой вопрос по портфелю…"
              disabled={loading}
              className="flex-1 px-3 py-2 rounded-xl border border-peach-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-peach-300 disabled:opacity-50"
            />
            <button
              onClick={() => custom.trim() && run(custom.trim())}
              disabled={loading || !custom.trim()}
              className="btn-primary px-3 disabled:opacity-40"
            >
              {loading && !activePreset ? (
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                  <path d="M13 2L2 7l4.5 1.5L8 13l5-11z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
                </svg>
              )}
            </button>
          </div>

          {/* Result area */}
          <div className="flex-1 overflow-y-auto min-h-0 pr-0.5">
            {loading && !report && (
              <div className="flex flex-col items-center justify-center h-32 gap-3 text-gray-400">
                <svg className="animate-spin w-6 h-6 text-peach-300" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                <span className="text-sm">Claude анализирует портфель…</span>
              </div>
            )}

            {!loading && !report && (
              <div className="flex flex-col items-center justify-center h-32 text-gray-400 gap-2">
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                  <circle cx="18" cy="18" r="15" stroke="#ffd5c2" strokeWidth="1.5"/>
                  <path d="M12 24l3-3.5 3.5 3 4-6L26 12" stroke="#ffb899" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="text-sm">Выбери вопрос выше</span>
              </div>
            )}

            {report && <ReportView report={report} />}
          </div>
        </div>
      )}
    </div>
  )
}
