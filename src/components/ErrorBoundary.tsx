import { Component, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

/** Показывает запасной экран вместо белой страницы. Сама ошибка логируется в onCaughtError (main.tsx). */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="app">
        <div className="card fatal-error" role="alert">
          <h1>Что-то пошло не так</h1>
          <p>Задачи сохранены в браузере. Перезагрузите страницу, чтобы продолжить.</p>
          <button type="button" className="button button--primary" onClick={() => window.location.reload()}>
            Перезагрузить
          </button>
        </div>
      </div>
    )
  }
}
