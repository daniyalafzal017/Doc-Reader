import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../utils/cn'

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  size?: 'sm' | 'md' | 'lg'
}

export function Spinner({ size = 'md', className, ...props }: SpinnerProps) {
  const sizeClasses = {
    sm: 'h-3.5 w-3.5',
    md: 'h-5 w-5',
    lg: 'h-7 w-7',
  }[size]

  return (
    <Loader2
      className={cn('animate-spin text-primary', sizeClasses, className)}
      {...props}
    />
  )
}

export default Spinner
