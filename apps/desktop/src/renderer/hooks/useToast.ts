import { useState, useCallback } from 'react'
import type { ToastItem, ToastKind } from '../components/Toast'

let nextId = 1

export function parseError(err: unknown): { title: string; body?: string } {
  const msg = err instanceof Error ? err.message : String(err)

  if (/credit balance is too low|insufficient.*credit|billing/i.test(msg)) {
    return {
      title: 'Недостаточно кредитов',
      body: 'Пополни баланс на console.anthropic.com → Plans & Billing. Минимум $5.'
    }
  }
  if (/Could not resolve authentication|apiKey|authToken|X-Api-Key/i.test(msg)) {
    return {
      title: 'API ключ не найден',
      body: 'Проверь ANTHROPIC_API_KEY в файле .env и перезапусти приложение.'
    }
  }
  if (/401|Unauthorized|invalid.*key/i.test(msg)) {
    return {
      title: 'Неверный API ключ',
      body: 'Ключ не прошёл проверку Anthropic. Проверь значение в .env.'
    }
  }
  if (/429|rate.?limit|too many requests/i.test(msg)) {
    return {
      title: 'Превышен лимит запросов',
      body: 'Слишком много запросов к API. Подожди минуту и попробуй снова.'
    }
  }
  if (/ENOTFOUND|ECONNREFUSED|Network Error|ETIMEDOUT|fetch failed/i.test(msg)) {
    return {
      title: 'Нет подключения',
      body: 'Не удалось подключиться к серверу. Проверь интернет.'
    }
  }
  if (/overloaded|529/i.test(msg)) {
    return {
      title: 'Сервер Anthropic перегружен',
      body: 'Попробуй через несколько минут.'
    }
  }
  if (/holdings.*empty|portfolio.*empty|no tickers/i.test(msg)) {
    return {
      title: 'Портфель пуст',
      body: 'Добавь хотя бы одну акцию в Настройках.'
    }
  }
  if (/\b400\b|invalid_request_error|bad.?request/i.test(msg)) {
    return {
      title: 'Ошибка запроса',
      body: 'Не удалось выполнить запрос к API. Попробуй ещё раз.'
    }
  }
  if (/\b5[0-9]{2}\b|internal.?server|service.?unavailable/i.test(msg)) {
    return {
      title: 'Сервер недоступен',
      body: 'Временная ошибка на стороне API. Попробуй через минуту.'
    }
  }

  // Fallback — никаких технических деталей
  return { title: 'Что-то пошло не так. Попробуй ещё раз.' }
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const push = useCallback((kind: ToastKind, title: string, body?: string) => {
    const id = nextId++
    setToasts((prev) => [...prev, { id, kind, title, body }])
  }, [])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const error = useCallback((err: unknown) => {
    const { title, body } = parseError(err)
    push('error', title, body)
  }, [push])

  const success = useCallback((title: string, body?: string) => {
    push('success', title, body)
  }, [push])

  const info = useCallback((title: string, body?: string) => {
    push('info', title, body)
  }, [push])

  return { toasts, dismiss, error, success, info }
}
