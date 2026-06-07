import React, { useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import Settings from './components/Settings'
import StockNews from './components/StockNews'
import DigestNews from './components/DigestNews'
import SectorNews from './components/SectorNews'
import ToastStack from './components/Toast'
import Onboarding from './components/Onboarding'
import Widget from './components/Widget'
import { useToast } from './hooks/useToast'
import type {
  Portfolio, Tab, AnalysisReport, NewsItem,
  ArticleSummary, DeepAnalysisReport, UserProfile, LivePrice, TickerSearchResult, DigestItem
} from './types'

declare global {
  interface Window {
    api: {
      getPortfolio: () => Promise<Portfolio>
      savePortfolio: (d: Partial<Portfolio>) => Promise<void>
      getUserProfile: () => Promise<UserProfile>
      saveUserProfile: (p: UserProfile) => Promise<void>
      getLivePrices: () => Promise<LivePrice[]>
      analyzeNow: () => Promise<void>
      getNews: () => Promise<NewsItem[]>
      fetchArticle: (url: string) => Promise<string>
      getSectorNews: (tickers: string[]) => Promise<NewsItem[]>
      getDigest: () => Promise<DigestItem[]>
      getLoginItem: () => Promise<boolean>
      setLoginItem: (enabled: boolean) => Promise<void>
      summarizeArticle: (url: string, title: string, ticker: string) => Promise<{ summary: ArticleSummary; articleText: string }>
      deepAnalyze: (q: string) => Promise<DeepAnalysisReport>
      getDeepHistory: () => Promise<DeepAnalysisReport[]>
      searchTickers: (q: string) => Promise<TickerSearchResult[]>
      fetchQuote: (ticker: string) => Promise<{ ticker: string; price: number; change: number; changeAbs: number }>
      openLink: (url: string) => void
      closeWidget: () => void
      onUpdate: (cb: (r: AnalysisReport) => void) => () => void
    }
  }
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Портфель' },
  { id: 'news',      label: 'Новости'  },
  { id: 'markets',   label: 'Рынки'    },
  { id: 'settings',  label: 'Настройки'},
]

const isWidget = new URLSearchParams(window.location.search).get('mode') === 'widget'

export default function App() {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [newsSubTab, setNewsSubTab] = useState<'portfolio' | 'digest'>('portfolio')
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const toast = useToast()

  useEffect(() => {
    Promise.all([
      window.api.getPortfolio().then(setPortfolio),
      window.api.getUserProfile().then(setProfile)
    ]).catch(toast.error)

    const unsub = window.api.onUpdate((report) => {
      setPortfolio((p) => p ? { ...p, history: [report, ...p.history].slice(0, 30) } : p)
      toast.success('Анализ готов', report.summary.slice(0, 80) + (report.summary.length > 80 ? '…' : ''))
    })
    return unsub
  }, [])

  if (isWidget) return <Widget />

  const handleSave = async (data: Partial<Portfolio>) => {
    setLoading(true)
    try {
      await window.api.savePortfolio(data)
      setPortfolio(await window.api.getPortfolio())
      toast.success('Сохранено')
    } catch (err) { toast.error(err) }
    finally { setLoading(false) }
  }

  const handleProfileSave = async (p: UserProfile) => {
    await window.api.saveUserProfile(p)
    setProfile(p)
  }

  const handleAnalyzeNow = async () => {
    if (!portfolio?.holdings.length) {
      toast.info('Портфель пуст', 'Добавь хотя бы одну акцию в Настройках.')
      return
    }
    setAnalyzing(true)
    try { await window.api.analyzeNow() }
    catch (err) { toast.error(err) }
    finally { setAnalyzing(false) }
  }

  // Show onboarding on first launch
  if (profile && !profile.onboarded) {
    return (
      <>
        <Onboarding onDone={async (p) => { await handleProfileSave(p) }} />
        <ToastStack toasts={toast.toasts} onDismiss={toast.dismiss} />
      </>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-cream select-none">
      <div className="h-8 w-full" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

      <header className="flex items-center gap-2 px-6 pb-3">
        <div className="flex items-center gap-1.5 mr-auto">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-peach-300 to-peach-500 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2 12L6 7l3 3 5-7" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <span className="font-semibold text-gray-800 text-sm">Stock Advisor</span>
            {profile?.name && <span className="text-xs text-gray-400 ml-1.5">· {profile.name}</span>}
          </div>
        </div>

        <nav className="flex gap-1 bg-peach-50 rounded-xl p-1 border border-peach-100">
          {TABS.map(({ id, label }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                tab === id ? 'bg-white text-peach-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >{label}</button>
          ))}
        </nav>

        <button onClick={handleAnalyzeNow} disabled={analyzing}
          className="btn-primary text-sm flex items-center gap-2 ml-2"
        >
          {analyzing ? (
            <><svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>Анализ…</>
          ) : (
            <><svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1v2M7 11v2M1 7h2M11 7h2M3.22 3.22l1.41 1.41M9.37 9.37l1.41 1.41M3.22 10.78l1.41-1.41M9.37 4.63l1.41-1.41" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>Анализ сейчас</>
          )}
        </button>
      </header>

      <main className="flex-1 overflow-hidden px-6 pb-6">
        {portfolio ? (
          <>
            {tab === 'dashboard' && <Dashboard portfolio={portfolio} onError={toast.error} />}
            {tab === 'news' && (
              <div className="card h-full overflow-hidden flex flex-col">
                {/* Sub-navigation */}
                <div className="flex gap-1 bg-peach-50 rounded-xl p-1 border border-peach-100 mb-4 shrink-0">
                  {([
                    { id: 'portfolio', label: 'Мой портфель' },
                    { id: 'digest',    label: 'Дайджест' },
                  ] as { id: 'portfolio' | 'digest'; label: string }[]).map(({ id, label }) => (
                    <button key={id} onClick={() => setNewsSubTab(id)}
                      className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                        newsSubTab === id ? 'bg-white text-peach-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >{label}</button>
                  ))}
                </div>
                {newsSubTab === 'portfolio' && <StockNews onError={toast.error} />}
                {newsSubTab === 'digest'    && <DigestNews onError={toast.error} />}
              </div>
            )}
            {tab === 'markets' && (
              <div className="card h-full overflow-hidden flex flex-col">
                <SectorNews profile={profile} onError={toast.error} />
              </div>
            )}
            {tab === 'settings' && (
              <Settings
                portfolio={portfolio} profile={profile}
                onSave={handleSave} onProfileSave={handleProfileSave} loading={loading}
              />
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-full">
            <svg className="animate-spin w-8 h-8 text-peach-300" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        )}
      </main>
      <ToastStack toasts={toast.toasts} onDismiss={toast.dismiss} />
    </div>
  )
}
