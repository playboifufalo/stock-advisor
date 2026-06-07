import React, { useState } from 'react'
import type { UserProfile } from '../types'

const SECTORS = [
  { id: 'Технологии',   emoji: '💻' },
  { id: 'Финансы',      emoji: '🏦' },
  { id: 'Здравоохранение', emoji: '🏥' },
  { id: 'Энергетика',   emoji: '⚡' },
  { id: 'Потребтовары', emoji: '🛒' },
  { id: 'Агросектор',   emoji: '🌾' },
  { id: 'Недвижимость', emoji: '🏢' },
  { id: 'Металлы',      emoji: '🪨' },
  { id: 'Автомобили',   emoji: '🚗' },
  { id: 'Аэрокосмос',   emoji: '🚀' },
]

export default function Onboarding({ onDone }: { onDone: (p: UserProfile) => void }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [sectors, setSectors] = useState<string[]>([])

  const toggleSector = (id: string) =>
    setSectors((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id])

  const finish = () => {
    onDone({ name: name.trim() || 'Инвестор', sectors, onboarded: true })
  }

  return (
    <div className="flex items-center justify-center h-screen bg-cream">
      <div className="w-full max-w-md mx-6">
        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {[0, 1].map((i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-peach-400' : 'bg-peach-100'}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-6">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-peach-300 to-peach-500 flex items-center justify-center mb-4">
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <path d="M3 17L8 11l4 4 7-9" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Добро пожаловать</h1>
              <p className="text-gray-500 mt-1">Stock Advisor — AI-помощник для твоего портфеля</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">Как тебя зовут?</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setStep(1)}
                placeholder="Имя или никнейм"
                className="w-full px-4 py-3 rounded-xl border border-peach-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-peach-300"
                autoFocus
              />
            </div>

            <button onClick={() => setStep(1)} className="btn-primary w-full py-3 text-base">
              Продолжить →
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Какие секторы тебя интересуют?</h2>
              <p className="text-gray-500 text-sm mt-1">Claude будет учитывать твои интересы при анализе</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SECTORS.map(({ id, emoji }) => {
                const active = sectors.includes(id)
                return (
                  <button
                    key={id}
                    onClick={() => toggleSector(id)}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all duration-150 ${
                      active
                        ? 'bg-peach-50 border-peach-400 text-peach-700'
                        : 'bg-white border-peach-100 text-gray-600 hover:border-peach-200'
                    }`}
                  >
                    <span className="text-base">{emoji}</span>
                    <span>{id}</span>
                    {active && (
                      <svg className="ml-auto w-4 h-4 text-peach-500" fill="none" viewBox="0 0 16 16">
                        <path d="M3 8l3.5 3.5 6.5-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep(0)} className="btn-secondary flex-1 py-3">
                ← Назад
              </button>
              <button onClick={finish} className="btn-primary flex-1 py-3 text-base">
                Начать →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
