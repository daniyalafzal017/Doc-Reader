import * as React from 'react'
import { Button, type ButtonProps } from './ui/button'
import { Loader2 } from 'lucide-react'
import { cn } from '../utils/cn'

export type ThemeButtonVariant =
  | 'default'
  | 'primary'
  | 'admin'
  | 'glow'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'destructive'

export interface ThemeButtonProps extends Omit<ButtonProps, 'variant'> {
  variant?: ThemeButtonVariant
  isLoading?: boolean
  loadingText?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const ThemeButton = React.forwardRef<HTMLButtonElement, ThemeButtonProps>(
  (
    {
      children,
      className,
      variant = 'primary',
      size = 'default',
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      disabled,
      ...props
    },
    ref
  ) => {
    const resolvedVariant =
      variant === 'primary' ? 'default' : variant === 'admin' ? 'admin' : variant

    return (
      <Button
        ref={ref}
        variant={resolvedVariant as ButtonProps['variant']}
        size={size}
        disabled={disabled || isLoading}
        className={cn(
          'relative font-medium tracking-wide shadow-sm transition-all duration-200 active:scale-[0.98]',
          variant === 'primary' &&
            'bg-gradient-to-r from-primary to-primary-hover text-primary-foreground shadow-glow-primary',
          variant === 'admin' &&
            'bg-gradient-to-r from-primary via-primary-hover to-accent text-primary-foreground shadow-glow-primary border-none',
          variant === 'glow' &&
            'bg-gradient-to-r from-primary via-primary-hover to-accent text-primary-foreground shadow-glow-primary',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-current" />
            <span>{loadingText || children}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
          </span>
        )}
      </Button>
    )
  }
)

ThemeButton.displayName = 'ThemeButton'
