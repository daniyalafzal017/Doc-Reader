import * as React from 'react'
import { Input, type InputProps } from './ui/Input'
import { Label } from './ui/Label'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '../utils/cn'

export interface ThemeInputProps extends Omit<InputProps, 'prefix'> {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  containerClassName?: string
}

export const ThemeInput = React.forwardRef<HTMLInputElement, ThemeInputProps>(
  (
    {
      id,
      label,
      error,
      helperText,
      leftIcon,
      type = 'text',
      className,
      containerClassName,
      ...props
    },
    ref
  ) => {
    const inputId = id || React.useId()
    const [showPassword, setShowPassword] = React.useState(false)
    const isPasswordType = type === 'password'
    const computedType = isPasswordType && showPassword ? 'text' : type

    return (
      <div className={cn('w-full space-y-1.5', containerClassName)}>
        {label && (
          <div className="flex items-center justify-between">
            <Label
              htmlFor={inputId}
              className={cn(error ? 'text-destructive' : 'text-muted-foreground')}
            >
              {label}
            </Label>
          </div>
        )}

        <div className="relative">
          {leftIcon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
              {leftIcon}
            </div>
          )}

          <Input
            id={inputId}
            ref={ref}
            type={computedType}
            className={cn(
              leftIcon && 'pl-10',
              isPasswordType && 'pr-10',
              error && 'border-destructive focus-visible:ring-destructive',
              className
            )}
            {...props}
          />

          {isPasswordType && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
              tabIndex={-1}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {error && (
          <p className="text-xs font-medium text-destructive animate-fade-in">
            {error}
          </p>
        )}

        {!error && helperText && (
          <p className="text-xs text-muted-foreground">{helperText}</p>
        )}
      </div>
    )
  }
)

ThemeInput.displayName = 'ThemeInput'
