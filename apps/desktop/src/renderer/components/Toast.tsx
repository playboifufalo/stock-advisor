import React, { useEffect } from 'react'

export type ToastKind = 'error' | 'success' | 'info'

export interface ToastItem {
  id: number
  kind: ToastKind
  title: string
  body?: string
}

interface Props {
  toasts: ToastItem[]
  onDismiss: (id: number) => void
}

const STYLES: Record<ToastKind, { wrap: string; icon: React.ReactNode }> = {
  error: {
    wrap: 'bg-white border-red-200 shadow-red-50',
    icon: (
      <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6.5" stroke="#ef4444" strokeWidth="1.5"/>
          <path d="M8 5v3.5M8 11h.01" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </div>
    )
  },
  success: {
    wrap: 'bg-white border-emerald-200 shadow-emerald-50',
    icon: (
      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6.5" stroke="#10b981" strokeWidth="1.5"/>
          <path d="M5 8l2 2 4-4" stroke="#10b981" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
    )
  },
  info: {
    wrap: 'bg-white border-peach-200 shadow-peach-50',
    icon: (
      <div className="w-8 h-8 rounded-lg bg-peach-50 flex items-center justify-center shrink-0">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6.5" stroke="#ff7048" strokeWidth="1.5"/>
          <path d="M8 7v4M8 5h.01" stroke="#ff7048" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </div>
    )
  }
}

const AUTO_DISMISS_MS: Record<ToastKind, number> = {
  success: 3000,
  info: 4000,
  error: 7000
}

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: () => void }) {
  const style = STYLES[toast.kind]

  useEffect(() => {
    const t = setTimeout(onDismiss, AUTO_DISMISS_MS[toast.kind])
    return () => clearTimeout(t)
  }, [toast.id])

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg max-w-sm w-full pointer-events-auto ${style.wrap}`}
      style={{ animation: 'slideIn 0.2s ease-out' }}
    >
      {style.icon}
      <div className="flex-1 min-w-0 pt-0.5">
        <p className="text-sm font-semibold text-gray-800 leading-tight">{toast.title}</p>
        {toast.body && (
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{toast.body}</p>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="text-gray-300 hover:text-gray-500 transition-colors shrink-0 mt-0.5"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </button>
    </div>
  )
}

export default function ToastStack({ toasts, onDismiss }: Props) {
  if (!toasts.length) return null

  return (
    <div className="fixed bottom-5 right-5 flex flex-col gap-2 z-50 pointer-events-none">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>
  )
}
