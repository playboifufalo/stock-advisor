import React, { useState } from 'react'
import type { AnalysisReport } from '../types'

interface Props {
  report: AnalysisReport | null
  history: AnalysisReport[]
}

function formatTime(ts: Date | string) {
  const d = new Date(ts)
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(ts: Date | string) {
  const d = new Date(ts)
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function NewsFeed({ report, history }: Props) {
  const [expanded, setExpanded] = useState<number | null>(0)

  if (!report) {
    return (
      <div className="card flex-1 flex flex-col items-center justify-center text-center text-gray-400 gap-3">
        <div className="w-12 h-12 rounded-2xl bg-peach-50 flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" stroke="#ffb899" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-500">Нет анализа</p>
          <p className="text-xs text-gray-400 mt-1">
            Нажмите «Анализ сейчас» чтобы получить рекомендации
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="card flex-1 flex flex-col overflow-hidden min-h-0">
      <h2 className="font-semibold text-gray-700 mb-3 shrink-0 flex items-center justify-between">
        <span>AI-анализ</span>
        <span className="text-xs font-normal text-gray-400">
          {formatDate(report.timestamp)} {formatTime(report.timestamp)}
        </span>
      </h2>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {history.map((r, i) => (
          <div
            key={i}
            className={`rounded-xl border transition-all duration-150 ${
              i === 0
                ? 'border-peach-200 bg-peach-50'
                : 'border-gray-100 bg-white hover:border-peach-100'
            }`}
          >
            <button
              className="w-full text-left px-4 py-3 flex items-start justify-between gap-2"
              onClick={() => setExpanded(expanded === i ? null : i)}
            >
              <p className={`text-sm leading-snug ${i === 0 ? 'text-gray-800 font-medium' : 'text-gray-600'} line-clamp-2`}>
                {r.summary}
              </p>
              <div className="flex flex-col items-end shrink-0 gap-1">
                <span className="text-xs text-gray-400">{formatTime(r.timestamp)}</span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform ${expanded === i ? 'rotate-180' : ''}`}
                  fill="none" viewBox="0 0 24 24"
                >
                  <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </button>

            {expanded === i && r.recommendations.length > 0 && (
              <div className="px-4 pb-4 space-y-2">
                <div className="h-px bg-peach-100" />
                <ul className="space-y-2 mt-3">
                  {r.recommendations.map((rec, j) => (
                    <li key={j} className="flex gap-2 text-sm text-gray-700 leading-snug">
                      <span className="w-1.5 h-1.5 rounded-full bg-peach-400 mt-1.5 shrink-0" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
