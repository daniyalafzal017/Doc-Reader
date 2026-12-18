import type { FC, ReactNode } from 'react'
import { Card } from './ui/card'
import { cn } from '../utils/cn'

export interface AuthCardProps {
  children: ReactNode
  className?: string
  variant?: 'user' | 'admin'
}

export const AuthCard: FC<AuthCardProps> = ({
  children,
  className,
  variant = 'user',
}) => {
  return (
    <div className="relative w-full max-w-md animate-fade-in">
      {/* Dynamic ambient backlight */}
      <div
        className={cn(
          'absolute -inset-1 rounded-3xl opacity-40 blur-xl transition-all duration-500',
          'bg-gradient-to-r from-primary via-sky-400 to-accent'
        )}
      />

      {/* Main Glassmorphic Card */}
      <Card
        className={cn(
          'relative border border-white/20 dark:border-white/10 bg-card/85 dark:bg-card/75 backdrop-blur-2xl shadow-2xl p-8 rounded-2xl',
          className
        )}
      >
        {children}
      </Card>
    </div>
  )
}
