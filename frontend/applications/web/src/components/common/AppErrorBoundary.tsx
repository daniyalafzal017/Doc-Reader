import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react'
import { ThemeButton } from '@packages/library'

interface AppErrorBoundaryProps {
  children: ReactNode
}

interface AppErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    error: null,
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info.componentStack)
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  private handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background text-foreground px-4 py-10">
        <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-7 sm:p-9 text-center space-y-5 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              Something went wrong
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              An unexpected view error occurred. You can try rendering again or reload the
              page to fetch the latest modules.
            </p>
          </div>

          {this.state.error?.message && (
            <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-left text-xs font-mono text-destructive break-words">
              {this.state.error.message}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={this.handleReset}
              className="w-full sm:w-auto"
            >
              Try Again
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={this.handleReload}
              className="w-full sm:w-auto"
            >
              Reload Page
            </ThemeButton>
          </div>
        </div>
      </div>
    )
  }
}

export default AppErrorBoundary
