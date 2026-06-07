import React, { useEffect, useState } from 'react'
import type { LivePrice, AnalysisReport } from '../types'

function timeStr() {
  return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export default function Widget() {
  const [prices, setPrices] = useState<LivePrice[]>([])
  const [lastReport, setLastReport] = useState<AnalysisReport | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string>('')
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    setLoading(true)
    try {
      const data = await window.api.getLivePrices()
      setPrices(data as LivePrice[])
      setUpdatedAt(timeStr())
    } catch {/* silent */}
    finally { setLoading(false) }
  }

  useEffect(() => {
    refresh()
    const interval = setInterval(refresh, 60_000)
    const unsub = window.api.onUpdate((r) => setLastReport(r))
    return () => { clearInterval(interval); unsub() }
  }, [])

  const totalInvested = 0 // widget doesn't have holdings context — just prices

  return (
    <div className="flex flex-col h-screen bg-cream overflow-hidden" style={{ borderRadius: 12 }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-peach-300 to-peach-500 flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M1.5 9L4.5 5.5l2.5 2.5 3.5-5" stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-800">Stock Advisor</span>
        </div>
        <div className="flex items-center gap-2">
          {updatedAt && <span className="text-xs text-gray-400">{updatedAt}</span>}
          <button
            onClick={refresh}
            className={`text-gray-400 hover:text-peach-500 transition-colors ${loading ? 'animate-spin' : ''}`}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M11.9 2.1A6 6 0 1012 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              <path d="M12 2v3h-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button
            onClick={() => window.api.closeWidget()}
            className="text-gray-300 hover:text-gray-500 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Prices list */}
      <div className="flex-1 overflow-y-auto px-3 pb-2">
        {loading && prices.length === 0 && (
          <div className="flex items-center justify-center h-24">
            <svg className="animate-spin w-5 h-5 text-peach-300" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        )}

        {prices.map((p) => {
          const pos = p.change >= 0
          return (
            <div key={p.ticker} className="flex items-center gap-3 bg-white rounded-xl border border-peach-100 px-4 py-3 mb-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 text-sm">{p.ticker}</span>
                </div>
                <span className="text-xs text-gray-400">{pos ? '▲' : '▼'} {Math.abs(p.changeAbs).toFixed(2)} $</span>
              </div>
              <div className="text-right">
                <div className="font-semibold text-gray-900 text-sm">${p.price.toFixed(2)}</div>
                <div className={`text-xs font-medium ${pos ? 'text-emerald-600' : 'text-red-500'}`}>
                  {pos ? '+' : ''}{p.change.toFixed(2)}%
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Latest AI note */}
      {lastReport && (
        <div className="mx-3 mb-3 bg-peach-50 border border-peach-200 rounded-xl px-3 py-2.5 shrink-0">
          <p className="text-xs text-gray-500 font-medium mb-1">Последний анализ</p>
          <p className="text-xs text-gray-700 leading-relaxed line-clamp-3">{lastReport.summary}</p>
        </div>
      )}

      {/* Footer */}
      <div className="px-3 pb-3 shrink-0">
        <button
          onClick={() => window.api.closeWidget()}
          className="w-full btn-secondary text-xs py-2"
        >
          Открыть приложение
        </button>
      </div>
    </div>
  )
}
