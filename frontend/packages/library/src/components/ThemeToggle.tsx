import { useState, useEffect, type FC } from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '../utils/cn'

export interface ThemeToggleProps {
  theme?: 'dark' | 'light'
  onToggle?: () => void
  className?: string
}

export const ThemeToggle: FC<ThemeToggleProps> = ({
  theme: controlledTheme,
  onToggle,
  className,
}) => {
  const [internalDark, setInternalDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark')
    }
    return true
  })

  useEffect(() => {
    if (controlledTheme) {
      setInternalDark(controlledTheme === 'dark')
    }
  }, [controlledTheme])

  const handleToggle = () => {
    if (onToggle) {
      onToggle()
    } else {
      const next = !internalDark
      setInternalDark(next)
      if (next) {
        document.documentElement.classList.add('dark')
        localStorage.setItem('intelli_theme', 'dark')
      } else {
        document.documentElement.classList.remove('dark')
        localStorage.setItem('intelli_theme', 'light')
      }
    }
  }

  const isDark = controlledTheme ? controlledTheme === 'dark' : internalDark

  return (
    <button
      onClick={handleToggle}
      type="button"
      className={cn(
        'relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card/80 text-foreground shadow-sm transition-all hover:bg-accent/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary backdrop-blur-sm',
        className
      )}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      aria-label="Toggle theme"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 text-indigo-600 transition-transform hover:-rotate-12" />
      )}
    </button>
  )
}
