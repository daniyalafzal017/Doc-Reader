import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface SidepaneProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  children: React.ReactNode
  className?: string
  side?: 'right' | 'left'
}

export const Sidepane: React.FC<SidepaneProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  className,
  side = 'right',
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in-0"
        onClick={onClose}
      />

      {/* Pane Content */}
      <div
        className={cn(
          'relative z-50 h-full w-full max-w-md bg-card border-border p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in duration-300',
          side === 'right'
            ? 'ml-auto border-l slide-in-from-right'
            : 'mr-auto border-r slide-in-from-left',
          className
        )}
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-border/60">
            <div>
              {title && <h2 className="text-base font-bold text-foreground">{title}</h2>}
              {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
            </div>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-lg border border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="py-4">{children}</div>
        </div>
      </div>
    </div>
  )
}
