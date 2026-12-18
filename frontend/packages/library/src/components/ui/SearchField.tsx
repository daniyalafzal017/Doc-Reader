import * as React from 'react'
import { Search } from 'lucide-react'
import { Input } from './Input'
import { cn } from '../../utils/cn'

export interface SearchFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void
}

export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  ({ className, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          ref={ref}
          type="search"
          className={cn('pl-9 h-9 text-xs rounded-lg border-border/70 bg-card/60', className)}
          {...props}
        />
      </div>
    )
  }
)

SearchField.displayName = 'SearchField'
