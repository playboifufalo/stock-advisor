import React, { useEffect, useState } from 'react'
import type { Portfolio, LivePrice } from '../types'
import PriceChart from './PriceChart'
import NewsFeed from './NewsFeed'
import StockNews from './StockNews'
import DeepAnalysis from './DeepAnalysis'

interface Props {
  portfolio: Portfolio
  onError: (err: unknown) => void
}

type RightPanel = 'ai' | 'news' | 'deep'

export default function Dashboard({ portfolio, onError }: Props) {
  const [selectedTicker, setSelectedTicker] = useState<string | null>(
    portfolio.holdings[0]?.ticker ?? null
  )
  const [rightPanel, setRightPanel] = useState<RightPanel>('ai')
  const [prices, setPrices] = useState<LivePrice[]>([])
  const [pricesLoading, setPricesLoading] = useState(false)

  const tickerKey = portfolio.holdings.map((h) => h.ticker).join(',')

  useEffect(() => {
    if (!portfolio.holdings.length) return
    setPricesLoading(true)
    window.api.getLivePrices()
      .then(setPrices)
      .catch(onError)
      .finally(() => setPricesLoading(false))

    const interval = setInterval(() => {
      window.api.getLivePrices().then(setPrices).catch(() => {/* silent */})
    }, 60_000)
    return () => clearInterval(interval)
  }, [tickerKey])

  const priceMap = Object.fromEntries(prices.map((p) => [p.ticker, p]))

  const totalInvested = portfolio.holdings.reduce(
    (sum, h) => sum + h.purchases.reduce((s, p) => s + p.amount, 0), 0
  )

  // Calculate total shares for a holding, using priceAtPurchase when shares not set explicitly
  function calcShares(holding: Portfolio['holdings'][0]): number | null {
    let total = 0
    for (const p of holding.purchases) {
      if (p.shares != null) {
        total += p.shares
      } else if (p.priceAtPurchase != null && p.priceAtPurchase > 0) {
        total += p.amount / p.priceAtPurchase
      } else {
        return null
      }
    }
    return total
  }

  // Total portfolio current value (null if any holding can't be calculated)
  let totalCurrentValue: number | null = 0
  for (const h of portfolio.holdings) {
    const shares = calcShares(h)
    const lp = priceMap[h.ticker]
    if (shares != null && lp) {
      totalCurrentValue = (totalCurrentValue ?? 0) + shares * lp.price
    } else if (prices.length > 0) {
      // Prices loaded but this holding can't be valued
      totalCurrentValue = null
      break
    }
  }
  const totalPnl = totalCurrentValue != null ? totalCurrentValue - totalInvested : null
  const totalPnlPct = totalPnl != null && totalInvested > 0 ? (totalPnl / totalInvested) * 100 : null

  const latestReport = portfolio.history[0] ?? null

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      {/* Portfolio summary bar */}
      {portfolio.holdings.length > 0 && (
        <div className="flex items-center gap-4 px-4 py-2.5 bg-white rounded-2xl border border-peach-100 shrink-0">
          <div>
            <p className="text-xs text-gray-400">Вложено</p>
            <p className="text-sm font-semibold text-gray-800">
              ${totalInvested.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
          </div>

          {totalCurrentValue != null ? (
            <>
              <div className="w-px h-8 bg-peach-100" />
              <div>
                <p className="text-xs text-gray-400">Сейчас</p>
                <p className="text-sm font-semibold text-gray-800">
                  ${totalCurrentValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </div>
              <div className="w-px h-8 bg-peach-100" />
              <div>
                <p className="text-xs text-gray-400">Итого P&L</p>
                <p className={`text-sm font-bold ${(totalPnl ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {(totalPnl ?? 0) >= 0 ? '+' : ''}${(totalPnl ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  {totalPnlPct != null && (
                    <span className="font-medium text-xs ml-1">
                      ({totalPnlPct >= 0 ? '+' : ''}{totalPnlPct.toFixed(1)}%)
                    </span>
                  )}
                </p>
              </div>
            </>
          ) : pricesLoading ? (
            <>
              <div className="w-px h-8 bg-peach-100" />
              <div className="h-4 w-24 bg-peach-50 rounded animate-pulse" />
            </>
          ) : null}

          <div className="ml-auto text-xs text-gray-300">
            {prices.length > 0 ? 'Цены обновлены' : ''}
          </div>
        </div>
      )}

      {/* Holdings row */}
      <div className="flex gap-3 overflow-x-auto pb-1 shrink-0">
        {portfolio.holdings.map((h) => {
          const invested = h.purchases.reduce((s, p) => s + p.amount, 0)
          const totalShares = calcShares(h)
          const weight = totalInvested > 0 ? ((invested / totalInvested) * 100).toFixed(0) : '0'
          const lp = priceMap[h.ticker]
          const currentValue = totalShares != null && lp ? totalShares * lp.price : null
          const pnl = currentValue != null ? currentValue - invested : null
          const pnlPct = pnl != null && invested > 0 ? (pnl / invested) * 100 : null
          const isSelected = selectedTicker === h.ticker
          const pos = lp ? lp.change >= 0 : null

          return (
            <button
              key={h.ticker}
              onClick={() => setSelectedTicker(h.ticker)}
              className={`flex-shrink-0 rounded-2xl p-4 text-left transition-all duration-150 border ${
                isSelected
                  ? 'bg-white border-peach-300 shadow-md'
                  : 'bg-white border-peach-100 hover:border-peach-200'
              }`}
              style={{ minWidth: 165 }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-gray-900 text-base">{h.ticker}</span>
                {portfolio.holdings.length > 1 && (
                  <span className="tag-neutral">{weight}%</span>
                )}
              </div>

              {/* Current price */}
              {lp ? (
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="text-sm font-semibold text-gray-800">${lp.price.toFixed(2)}</span>
                  <span className={`text-xs font-medium ${pos ? 'text-emerald-600' : 'text-red-500'}`}>
                    {pos ? '+' : ''}{lp.change.toFixed(2)}%
                  </span>
                </div>
              ) : pricesLoading ? (
                <div className="h-5 w-16 bg-peach-50 rounded animate-pulse mb-1" />
              ) : null}

              {/* Invested */}
              <div className="text-xs text-gray-400">
                ${invested.toLocaleString(undefined, { maximumFractionDigits: 0 })} вложено
              </div>

              {/* P&L */}
              {pnl != null && pnlPct != null && (
                <div className={`text-xs font-medium mt-0.5 ${pnl >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {pnl >= 0 ? '+' : ''}${pnl.toFixed(0)} ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(1)}%)
                </div>
              )}
            </button>
          )
        })}

        {portfolio.holdings.length === 0 && (
          <div className="card w-full text-center text-gray-400 py-8">
            Портфель пуст. Добавьте акции в настройках.
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 grid grid-cols-5 gap-4 overflow-hidden min-h-0">
        {/* Chart */}
        <div className="col-span-3 card overflow-hidden flex flex-col">
          <div className="flex items-start justify-between mb-4 shrink-0">
            <h2 className="font-semibold text-gray-700">
              {selectedTicker ? `График цены · ${selectedTicker}` : 'График'}
            </h2>
            {selectedTicker && priceMap[selectedTicker] && (() => {
              const lp = priceMap[selectedTicker]
              const pos = lp.change >= 0
              return (
                <div className="text-right">
                  <div className="font-semibold text-gray-900">${lp.price.toFixed(2)}</div>
                  <div className={`text-xs font-medium ${pos ? 'text-emerald-600' : 'text-red-500'}`}>
                    {pos ? '▲' : '▼'} {Math.abs(lp.changeAbs).toFixed(2)} $ ({pos ? '+' : ''}{lp.change.toFixed(2)}%)
                  </div>
                </div>
              )
            })()}
          </div>
          <div className="flex-1 min-h-0">
            <PriceChart ticker={selectedTicker} />
          </div>
        </div>

        {/* Right panel */}
        <div className="col-span-2 flex flex-col gap-0 overflow-hidden min-h-0 card !p-0">
          {/* Panel tabs */}
          <div className="flex border-b border-peach-100 px-1 pt-1 shrink-0">
            {([
              { id: 'ai',   label: 'Сводка' },
              { id: 'news', label: selectedTicker ? `${selectedTicker}` : 'Новости' },
              { id: 'deep', label: 'Анализ' },
            ] as { id: RightPanel; label: string }[]).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setRightPanel(id)}
                className={`flex-1 py-2.5 text-sm font-medium rounded-t-lg transition-colors duration-150 ${
                  rightPanel === id
                    ? 'text-peach-600 bg-peach-50 border-b-2 border-peach-400'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-hidden p-4 min-h-0">
            {rightPanel === 'ai' && <NewsFeed report={latestReport} history={portfolio.history} />}
            {rightPanel === 'news' && <StockNews filterTicker={selectedTicker} onError={onError} />}
            {rightPanel === 'deep' && <DeepAnalysis onError={onError} />}
          </div>
        </div>
      </div>
    </div>
  )
}
