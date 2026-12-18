import * as React from 'react'
import { Tooltip } from './Tooltip'
import { cn } from '../../utils/cn'

export interface TruncatedValueProps {
  value?: string | number
  tooltipValue?: string | number
  field?: string
  className?: string
  children?: React.ReactNode
}

export function TruncatedValue({
  value,
  tooltipValue,
  field,
  className,
  children,
}: TruncatedValueProps) {
  const displayTooltip = tooltipValue ?? value

  const content = children ?? (
    <span className={cn('truncate block text-xs text-muted-foreground', className)}>
      {field && <span className="font-semibold text-foreground">{field}: </span>}
      {value}
    </span>
  )

  if (!displayTooltip) return <>{content}</>

  return (
    <Tooltip content={displayTooltip}>
      <span className="inline-block max-w-full truncate">{content}</span>
    </Tooltip>
  )
}
