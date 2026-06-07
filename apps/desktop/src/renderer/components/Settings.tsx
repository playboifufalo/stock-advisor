import React, { useState, useEffect, useRef } from 'react'
import type { Portfolio, Holding, Purchase, UserProfile, TickerSearchResult, LivePrice } from '../types'

interface Props {
  portfolio: Portfolio
  profile: UserProfile | null
  onSave: (d: Partial<Portfolio>) => Promise<void>
  onProfileSave: (p: UserProfile) => Promise<void>
  loading: boolean
}

const HORIZONS = ['1 год', '2–3 года', '3–5 лет', '5–10 лет', '10+ лет']
const RISK_PROFILES: { id: string; label: string; desc: string }[] = [
  { id: 'консервативный', label: 'Консервативный', desc: 'Сохранение капитала важнее роста. Подходит тем, кто не готов к просадкам.' },
  { id: 'умеренный',      label: 'Умеренный',      desc: 'Баланс роста и защиты. Подходит большинству с горизонтом от 3 лет.' },
  { id: 'агрессивный',    label: 'Агрессивный',    desc: 'Максимальный рост. Готовность к просадке 30–50%.' },
]
const SECTORS = [
  { id: 'Технологии', emoji: '💻' }, { id: 'Финансы', emoji: '🏦' },
  { id: 'Здравоохранение', emoji: '🏥' }, { id: 'Энергетика', emoji: '⚡' },
  { id: 'Потребтовары', emoji: '🛒' }, { id: 'Агросектор', emoji: '🌾' },
  { id: 'Недвижимость', emoji: '🏢' }, { id: 'Металлы', emoji: '🪨' },
  { id: 'Автомобили', emoji: '🚗' }, { id: 'Аэрокосмос', emoji: '🚀' },
]

function uid() { return Math.random().toString(36).slice(2) }
function today() { return new Date().toISOString().slice(0, 10) }

// ── Stock Picker ──────────────────────────────────────────────────────────────
interface PickerProps {
  onAdd: (ticker: string, purchase: Purchase) => void
}

function StockPicker({ onAdd }: PickerProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TickerSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState<{ ticker: string; name: string } | null>(null)
  const [quote, setQuote] = useState<LivePrice | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)

  // Purchase form
  const [amount, setAmount] = useState('')
  const [shares, setShares] = useState('')
  const [date, setDate] = useState(today())
  // Which field was last edited by the user (to avoid circular updates)
  const [lastEdited, setLastEdited] = useState<'amount' | 'shares' | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (query.length < 1) { setResults([]); return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try {
        const data = await window.api.searchTickers(query)
        setResults(data)
      } catch { /* silent */ }
      finally { setSearching(false) }
    }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query])

  const selectTicker = async (r: TickerSearchResult) => {
    setSelected(r)
    setResults([])
    setQuery('')
    setQuoteLoading(true)
    try {
      const q = await window.api.fetchQuote(r.ticker)
      setQuote(q)
      // Pre-fill amount hint if we know price
    } catch { /* silent */ }
    finally { setQuoteLoading(false) }
  }

  // Derived equivalents based on current quote price
  const currentPrice = quote?.price ?? null
  const sharesFromAmount = currentPrice && amount && !shares
    ? parseFloat(amount) / currentPrice : null
  const amountFromShares = currentPrice && shares && !amount
    ? parseFloat(shares) * currentPrice : null

  const handleAdd = () => {
    if (!selected) return
    const amountNum = amount ? parseFloat(amount)
      : amountFromShares ? amountFromShares : 0
    if (amountNum <= 0) return
    const sharesNum = shares ? parseFloat(shares)
      : sharesFromAmount ? sharesFromAmount : undefined
    const purchase: Purchase = {
      id: uid(),
      date,
      amount: amountNum,
      ...(sharesNum ? { shares: sharesNum, priceAtPurchase: amountNum / sharesNum } : {})
    }
    onAdd(selected.ticker, purchase)
    setSelected(null)
    setQuote(null)
    setAmount('')
    setShares('')
    setLastEdited(null)
    setDate(today())
  }

  const pos = quote ? quote.change >= 0 : null

  return (
    <div>
      {!selected ? (
        <div className="relative" ref={dropdownRef}>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-peach-200 bg-white">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-gray-400 shrink-0">
              <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4"/>
              <path d="M9.5 9.5l2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
            <input
              type="text"
              placeholder="Поиск по тикеру или названию…"
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              className="flex-1 text-sm bg-transparent focus:outline-none text-gray-700 placeholder-gray-400"
            />
            {searching && (
              <svg className="animate-spin w-3.5 h-3.5 text-peach-400 shrink-0" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            )}
          </div>

          {results.length > 0 && (
            <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-peach-100 rounded-xl shadow-lg overflow-hidden">
              {results.map((r) => (
                <button
                  key={r.ticker}
                  onClick={() => selectTicker(r)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-peach-50 transition-colors text-left"
                >
                  <div>
                    <span className="font-bold text-gray-900 text-sm">{r.ticker}</span>
                    <span className="text-xs text-gray-400 ml-2">{r.name}</span>
                  </div>
                  <span className="text-xs text-gray-300">{r.exchange}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="border border-peach-200 rounded-xl overflow-hidden">
          {/* Selected ticker header with live price */}
          <div className="flex items-center gap-3 bg-peach-50 px-4 py-3">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900">{selected.ticker}</span>
                <span className="text-xs text-gray-400">{selected.name}</span>
              </div>
              {quoteLoading ? (
                <div className="h-4 w-24 bg-peach-100 rounded animate-pulse mt-1" />
              ) : quote ? (
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-sm font-semibold text-gray-800">${quote.price.toFixed(2)}</span>
                  <span className={`text-xs font-medium ${pos ? 'text-emerald-600' : 'text-red-500'}`}>
                    {pos ? '+' : ''}{quote.change.toFixed(2)}%
                  </span>
                  <span className={`text-xs ${pos ? 'text-emerald-500' : 'text-red-400'}`}>
                    ({pos ? '+' : ''}{quote.changeAbs.toFixed(2)} $)
                  </span>
                </div>
              ) : null}
            </div>
            <button
              onClick={() => { setSelected(null); setQuote(null) }}
              className="text-gray-300 hover:text-gray-500 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </button>
          </div>

          {/* Purchase form */}
          <div className="px-4 py-3 bg-white space-y-3">
            <p className="text-xs text-gray-400 font-medium">Детали покупки</p>
            <div className="flex gap-2 flex-wrap items-end">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Дата</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-peach-100 bg-white text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-peach-300"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Сумма $
                  {amountFromShares != null && (
                    <span className="ml-1 text-peach-500">≈ ${amountFromShares.toFixed(2)}</span>
                  )}
                </label>
                <input type="number" placeholder="1500" value={amount}
                  onChange={(e) => { setAmount(e.target.value); setLastEdited('amount') }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                  className="w-28 px-3 py-1.5 rounded-lg border border-peach-100 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-peach-300"
                />
              </div>

              <div className="text-xs text-gray-300 pb-2">или</div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Акций
                  {sharesFromAmount != null && (
                    <span className="ml-1 text-peach-500">≈ {sharesFromAmount.toFixed(4)} шт</span>
                  )}
                </label>
                <input type="number" placeholder="10" value={shares}
                  onChange={(e) => { setShares(e.target.value); setLastEdited('shares') }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                  className="w-24 px-3 py-1.5 rounded-lg border border-peach-100 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-peach-300"
                />
              </div>
            </div>

            {/* Confirmation hint */}
            {amount && shares && (
              <p className="text-xs text-gray-400">
                Цена за акцию: ${(parseFloat(amount) / parseFloat(shares)).toFixed(2)}
              </p>
            )}
            {currentPrice && !amount && !shares && (
              <p className="text-xs text-gray-300">
                Текущая цена: ${currentPrice.toFixed(2)} — введи сумму или количество акций
              </p>
            )}

            <button
              onClick={handleAdd}
              disabled={(!amount || parseFloat(amount) <= 0) && (!shares || parseFloat(shares) <= 0)}
              className="btn-primary w-full py-2 text-sm disabled:opacity-40"
            >
              Добавить в портфель
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main Settings ─────────────────────────────────────────────────────────────
export default function Settings({ portfolio, profile, onSave, onProfileSave, loading }: Props) {
  const [holdings, setHoldings] = useState<Holding[]>(
    portfolio.holdings.map((h) => ({ ...h, purchases: [...h.purchases] }))
  )
  const [horizon, setHorizon] = useState(portfolio.horizon)
  const [riskProfile, setRiskProfile] = useState(portfolio.riskProfile)
  const [sectors, setSectors] = useState<string[]>(profile?.sectors ?? [])
  const [userName, setUserName] = useState(profile?.name ?? '')
  const [expandedTicker, setExpandedTicker] = useState<string | null>(null)
  const [loginItem, setLoginItemState] = useState(false)

  useEffect(() => {
    window.api.getLoginItem().then(setLoginItemState).catch(() => {/* ignore */})
  }, [])

  const toggleLoginItem = async () => {
    const next = !loginItem
    setLoginItemState(next)
    await window.api.setLoginItem(next).catch(() => setLoginItemState(loginItem))
  }

  const toggleSector = (id: string) =>
    setSectors((p) => p.includes(id) ? p.filter((s) => s !== id) : [...p, id])

  const addHolding = (ticker: string, purchase: Purchase) => {
    const existing = holdings.find((h) => h.ticker === ticker)
    if (existing) {
      setHoldings(holdings.map((h) =>
        h.ticker === ticker ? { ...h, purchases: [...h.purchases, purchase] } : h
      ))
    } else {
      setHoldings([...holdings, { ticker, purchases: [purchase] }])
    }
    setExpandedTicker(ticker)
  }

  const addPurchase = (ticker: string) => {
    const purchase: Purchase = { id: uid(), date: today(), amount: 0 }
    setHoldings(holdings.map((h) =>
      h.ticker === ticker ? { ...h, purchases: [...h.purchases, purchase] } : h
    ))
  }

  const updatePurchase = (ticker: string, id: string, field: keyof Purchase, value: string) => {
    setHoldings(holdings.map((h) => {
      if (h.ticker !== ticker) return h
      return {
        ...h,
        purchases: h.purchases.map((p) => {
          if (p.id !== id) return p
          if (field === 'amount' || field === 'shares' || field === 'priceAtPurchase') {
            const num = parseFloat(value) || 0
            const updated = { ...p, [field]: num }
            if (field === 'shares' && updated.amount) updated.priceAtPurchase = updated.amount / num
            if (field === 'amount' && updated.shares) updated.priceAtPurchase = num / (updated.shares ?? 1)
            return updated
          }
          return { ...p, [field]: value }
        })
      }
    }))
  }

  const removePurchase = (ticker: string, id: string) => {
    setHoldings(holdings.map((h) => {
      if (h.ticker !== ticker) return h
      const purchases = h.purchases.filter((p) => p.id !== id)
      return purchases.length ? { ...h, purchases } : h
    }).filter((h) => h.purchases.length > 0))
  }

  const removeHolding = (ticker: string) => setHoldings(holdings.filter((h) => h.ticker !== ticker))

  const handleSave = async () => {
    await Promise.all([
      onSave({ holdings, horizon, riskProfile }),
      onProfileSave({ name: userName, sectors, onboarded: true })
    ])
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-5 pb-6">

        {/* Profile */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-700">Профиль</h2>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Имя</label>
            <input type="text" value={userName} onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-peach-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-peach-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-2">Горизонт</label>
            <div className="flex flex-wrap gap-2">
              {HORIZONS.map((h) => (
                <button key={h} onClick={() => setHorizon(h)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                    horizon === h ? 'bg-peach-400 text-white' : 'bg-peach-50 text-gray-600 hover:bg-peach-100 border border-peach-100'
                  }`}
                >{h}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-2">Риск-профиль</label>
            <div className="flex gap-2">
              {RISK_PROFILES.map(({ id, label }) => (
                <button key={id} onClick={() => setRiskProfile(id)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                    riskProfile === id ? 'bg-peach-400 text-white' : 'bg-peach-50 text-gray-600 hover:bg-peach-100 border border-peach-100'
                  }`}
                >{label}</button>
              ))}
            </div>
            {RISK_PROFILES.filter(({ id }) => id === riskProfile).map(({ desc }) => (
              <p key={desc} className="text-xs text-gray-400 mt-2 leading-relaxed">{desc}</p>
            ))}
          </div>
        </div>

        {/* Sectors */}
        <div className="card">
          <h2 className="font-semibold text-gray-700 mb-3">Интересующие секторы</h2>
          <div className="flex flex-wrap gap-2">
            {SECTORS.map(({ id, emoji }) => {
              const active = sectors.includes(id)
              return (
                <button key={id} onClick={() => toggleSector(id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm border transition-all ${
                    active ? 'bg-peach-50 border-peach-400 text-peach-700' : 'bg-white border-peach-100 text-gray-600 hover:border-peach-200'
                  }`}
                >
                  <span>{emoji}</span><span>{id}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Holdings */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-700">Портфель</h2>
            <span className="text-xs text-gray-400">
              {holdings.length} актив{holdings.length === 1 ? '' : holdings.length < 5 ? 'а' : 'ов'}
            </span>
          </div>

          {/* Existing holdings */}
          {holdings.length > 0 && (
            <div className="space-y-2 mb-5">
              {holdings.map((h) => {
                const total = h.purchases.reduce((s, p) => s + p.amount, 0)
                const totalShares = h.purchases.every((p) => p.shares != null)
                  ? h.purchases.reduce((s, p) => s + (p.shares ?? 0), 0) : null
                const isExpanded = expandedTicker === h.ticker

                return (
                  <div key={h.ticker} className="border border-peach-100 rounded-xl overflow-hidden">
                    {/* Holding row */}
                    <div className="flex items-center gap-3 px-4 py-3 bg-white">
                      <button
                        onClick={() => setExpandedTicker(isExpanded ? null : h.ticker)}
                        className="flex-1 flex items-center gap-3 text-left"
                      >
                        <svg
                          className={`w-3 h-3 text-gray-300 transition-transform shrink-0 ${isExpanded ? 'rotate-90' : ''}`}
                          fill="none" viewBox="0 0 12 12"
                        >
                          <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span className="font-bold text-gray-900">{h.ticker}</span>
                        <span className="text-xs text-gray-500">
                          ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })} · {h.purchases.length} покупк{h.purchases.length === 1 ? 'а' : h.purchases.length < 5 ? 'и' : ''}
                          {totalShares ? ` · ${totalShares.toFixed(2)} акц.` : ''}
                        </span>
                      </button>
                      <button onClick={() => addPurchase(h.ticker)}
                        className="text-xs text-peach-500 hover:text-peach-700 font-medium"
                      >+ покупка</button>
                      <button onClick={() => removeHolding(h.ticker)}
                        className="text-gray-300 hover:text-red-400 transition-colors ml-1"
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                          <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                        </svg>
                      </button>
                    </div>

                    {/* Purchases (expanded) */}
                    {isExpanded && (
                      <div className="divide-y divide-peach-50 border-t border-peach-100">
                        {h.purchases.map((p, pi) => (
                          <div key={p.id} className="flex items-center gap-2 px-4 py-2 bg-peach-50/50">
                            <span className="text-xs text-gray-400 w-4">{pi + 1}.</span>
                            <input type="date" value={p.date}
                              onChange={(e) => updatePurchase(h.ticker, p.id, 'date', e.target.value)}
                              className="px-2 py-1 rounded-lg border border-peach-100 bg-white text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-peach-300 w-32"
                            />
                            <div className="flex items-center gap-1">
                              <span className="text-xs text-gray-400">$</span>
                              <input type="number" value={p.amount || ''} placeholder="сумма"
                                onChange={(e) => updatePurchase(h.ticker, p.id, 'amount', e.target.value)}
                                className="w-24 px-2 py-1 rounded-lg border border-peach-100 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-peach-300"
                              />
                            </div>
                            <div className="flex items-center gap-1">
                              <input type="number" value={p.shares || ''} placeholder="акций"
                                onChange={(e) => updatePurchase(h.ticker, p.id, 'shares', e.target.value)}
                                className="w-20 px-2 py-1 rounded-lg border border-peach-100 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-peach-300"
                              />
                              <span className="text-xs text-gray-400">шт</span>
                            </div>
                            {p.priceAtPurchase ? (
                              <span className="text-xs text-gray-400">${p.priceAtPurchase.toFixed(2)}/акц</span>
                            ) : null}
                            <button onClick={() => removePurchase(h.ticker, p.id)}
                              className="ml-auto text-gray-300 hover:text-red-400 transition-colors"
                            >
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Add new holding via stock picker */}
          <div className={holdings.length > 0 ? 'border-t border-peach-100 pt-4' : ''}>
            <p className="text-xs text-gray-400 mb-2">Добавить акцию</p>
            <StockPicker onAdd={addHolding} />
          </div>
        </div>

        {/* System */}
        <div className="card space-y-3">
          <h2 className="font-semibold text-gray-700">Система</h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-700">Запускать при старте системы</p>
              <p className="text-xs text-gray-400 mt-0.5">
                Приложение будет работать в фоне и присылать анализ 3×/день даже после перезагрузки
              </p>
            </div>
            <button
              onClick={toggleLoginItem}
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ml-4 ${
                loginItem ? 'bg-peach-400' : 'bg-gray-200'
              }`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                loginItem ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </button>
          </div>

          <div className="bg-peach-50 border border-peach-100 rounded-xl px-3 py-2.5">
            <p className="text-xs text-gray-600 leading-relaxed">
              <span className="font-medium">Как работает 24/7:</span> когда ты закрываешь окно,
              приложение не выходит — оно прячется в трей (иконка в строке меню).
              Анализ портфеля в 08:00, 13:00 и 19:00 приходит уведомлением.
              Включи «Запускать при старте», чтобы это работало после перезагрузки Mac.
            </p>
          </div>
        </div>

        <button onClick={handleSave} disabled={loading}
          className="btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          {loading ? (
            <><svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>Сохранение…</>
          ) : 'Сохранить'}
        </button>
      </div>
    </div>
  )
}
