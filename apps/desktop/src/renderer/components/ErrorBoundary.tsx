import React from 'react'

interface State { error: Error | null }

export default class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="flex items-center justify-center h-screen bg-cream">
        <div className="card max-w-lg w-full mx-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="9" cy="9" r="7.5" stroke="#ef4444" strokeWidth="1.5"/>
                <path d="M9 6v4M9 12.5h.01" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <h2 className="font-semibold text-gray-800">Ошибка рендера</h2>
          </div>

          <p className="text-sm text-gray-500">
            Приложение столкнулось с неожиданной ошибкой. Нажми «Попробовать снова» или перезапусти приложение.
          </p>

          <button
            className="btn-primary w-full"
            onClick={() => this.setState({ error: null })}
          >
            Попробовать снова
          </button>
        </div>
      </div>
    )
  }
}
