export interface Purchase {
  id: string
  date: string        // YYYY-MM-DD
  amount: number      // $ invested
  shares?: number     // optional — filled when price known
  priceAtPurchase?: number
}

export interface Holding {
  ticker: string
  purchases: Purchase[]
}

export interface TickerSearchResult {
  ticker: string
  name: string
  exchange: string
}

export interface LivePrice {
  ticker: string
  price: number
  change: number      // % daily change
  changeAbs: number   // $ daily change
}

export interface NewsItem {
  ticker: string
  title: string
  publisher: string
  link: string
  publishedAt: string | Date
  summary?: string
}

export interface AnalysisReport {
  summary: string
  recommendations: string[]
  timestamp: Date | string
}

export interface Portfolio {
  holdings: Holding[]
  horizon: string
  riskProfile: string
  history: AnalysisReport[]
}

export interface UserProfile {
  name: string
  sectors: string[]   // interests: e.g. ['Технологии', 'Финансы']
  onboarded: boolean
}

export interface ArticleSummary {
  brief: string
  points: string[]
  impact: string
}

export interface DigestItem {
  title: string
  link: string
  description: string
  pubDate: Date | string
  source: string
}

export interface DeepAnalysisReport {
  title: string
  sections: { heading: string; body: string }[]
  conclusion: string
  timestamp: Date | string
}

export type Tab = 'dashboard' | 'news' | 'markets' | 'settings'
