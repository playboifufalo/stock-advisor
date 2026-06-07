import React, { useEffect, useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts'

interface PricePoint {
  date: string
  price: number
}

interface Props {
  ticker: string | null
}

const MOCK_DATA: Record<string, PricePoint[]> = {}

function generateMock(base: number): PricePoint[] {
  const data: PricePoint[] = []
  const now = new Date()
  let price = base
  for (let i = 90; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    price = Math.max(price * (1 + (Math.random() - 0.48) * 0.03), base * 0.7)
    data.push({
      date: d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' }),
      price: Math.round(price * 100) / 100
    })
  }
  return data
}

const BASES: Record<string, number> = {
  AAPL: 170,
  MSFT: 380,
  ASML: 820,
  GOOGL: 155,
  AMZN: 178
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-peach-200 rounded-xl shadow-lg px-3 py-2">
      <p className="text-xs text-gray-400 mb-0.5">{label}</p>
      <p className="font-semibold text-gray-900">${payload[0].value.toLocaleString()}</p>
    </div>
  )
}

export default function PriceChart({ ticker }: Props) {
  const [data, setData] = useState<PricePoint[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!ticker) return
    setLoading(true)

    // Use cached mock or generate
    if (!MOCK_DATA[ticker]) {
      MOCK_DATA[ticker] = generateMock(BASES[ticker] ?? 100)
    }

    setTimeout(() => {
      setData(MOCK_DATA[ticker])
      setLoading(false)
    }, 200)
  }, [ticker])

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-gray-300 text-sm">
        Выберите тикер
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <svg className="animate-spin w-6 h-6 text-peach-300" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
      </div>
    )
  }

  if (!data.length) return null

  const min = Math.min(...data.map((d) => d.price))
  const max = Math.max(...data.map((d) => d.price))
  const change = data.length > 1 ? data[data.length - 1].price - data[0].price : 0
  const changePct = data.length > 1 ? (change / data[0].price) * 100 : 0
  const positive = change >= 0

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <span className="text-2xl font-bold text-gray-900">
          ${data[data.length - 1]?.price.toLocaleString()}
        </span>
        <span className={positive ? 'tag-positive' : 'tag-negative'}>
          {positive ? '+' : ''}{change.toFixed(2)} ({positive ? '+' : ''}{changePct.toFixed(1)}%)
        </span>
        <span className="text-xs text-gray-400 ml-auto">3 мес.</span>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ffb899" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ffb899" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffeee6" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
              interval={14}
            />
            <YAxis
              domain={[min * 0.98, max * 1.02]}
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `$${v}`}
              width={48}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="price"
              stroke={positive ? '#f05030' : '#ef4444'}
              strokeWidth={2}
              fill="url(#priceGrad)"
              dot={false}
              activeDot={{ r: 4, fill: '#ff7048', strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
