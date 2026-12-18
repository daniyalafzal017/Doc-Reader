import * as React from 'react'
import { ConfirmationDialog } from './ConfirmationDialog'
import { LogOut } from 'lucide-react'

export interface LeaveConfirmationDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  itemName?: string
  itemType?: string
  title?: React.ReactNode
  description?: React.ReactNode
  confirmText?: string
  cancelText?: string
  isLoading?: boolean
  loadingText?: string
  icon?: React.ReactNode
}

export const LeaveConfirmationDialog: React.FC<LeaveConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  itemName,
  itemType = 'workspace',
  title,
  description,
  confirmText = 'Confirm Leave',
  cancelText = 'Stay',
  isLoading = false,
  loadingText = 'Leaving...',
  icon,
}) => {
  const resolvedTitle =
    title ?? (itemName ? `Leave "${itemName}"` : `Leave ${itemType}`)

  const resolvedDescription =
    description ?? (
      <>
        Are you sure you want to leave{' '}
        {itemName ? (
          <strong className="text-foreground font-semibold">"{itemName}"</strong>
        ) : (
          `this ${itemType}`
        )}
        ? You will forfeit immediate access to all associated files, discussions,
        and collaborative resources until re-invited.
      </>
    )

  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={resolvedTitle}
      description={resolvedDescription}
      confirmText={confirmText}
      cancelText={cancelText}
      variant="warning"
      icon={icon || <LogOut className="h-5 w-5" />}
      isLoading={isLoading}
      loadingText={loadingText}
      confirmButtonVariant="primary"
    />
  )
}

export default LeaveConfirmationDialog
