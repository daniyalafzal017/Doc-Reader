import * as React from 'react'
import { Accordion as RadixAccordion } from 'radix-ui'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn'

export const Accordion = RadixAccordion.Root

export const AccordionItem = React.forwardRef<
  React.ElementRef<typeof RadixAccordion.Item>,
  React.ComponentPropsWithoutRef<typeof RadixAccordion.Item>
>(({ className, ...props }, ref) => (
  <RadixAccordion.Item
    ref={ref}
    className={cn('border-b border-border/50 last:border-b-0', className)}
    {...props}
  />
))
AccordionItem.displayName = 'AccordionItem'

export interface AccordionTriggerProps
  extends React.ComponentPropsWithoutRef<typeof RadixAccordion.Trigger> {
  hideChevron?: boolean
  chevronClassName?: string
}

export const AccordionTrigger = React.forwardRef<
  React.ElementRef<typeof RadixAccordion.Trigger>,
  AccordionTriggerProps
>(({ className, children, hideChevron = false, chevronClassName, ...props }, ref) => (
  <RadixAccordion.Header className="flex w-full">
    <RadixAccordion.Trigger
      ref={ref}
      className={cn(
        'flex flex-1 items-center justify-between py-2 text-left text-xs font-semibold text-foreground transition-all duration-200 hover:text-primary [&[data-state=open]>svg]:rotate-180 select-none group',
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">{children}</div>
      {!hideChevron && (
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground',
            chevronClassName
          )}
        />
      )}
    </RadixAccordion.Trigger>
  </RadixAccordion.Header>
))
AccordionTrigger.displayName = RadixAccordion.Trigger.displayName

export const AccordionContent = React.forwardRef<
  React.ElementRef<typeof RadixAccordion.Content>,
  React.ComponentPropsWithoutRef<typeof RadixAccordion.Content>
>(({ className, children, ...props }, ref) => (
  <RadixAccordion.Content
    ref={ref}
    className={cn(
      'overflow-hidden text-xs transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down',
      className
    )}
    {...props}
  >
    <div className={cn('pb-2 pt-1', className)}>{children}</div>
  </RadixAccordion.Content>
))
AccordionContent.displayName = RadixAccordion.Content.displayName
