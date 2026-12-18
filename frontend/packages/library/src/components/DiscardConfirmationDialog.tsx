import * as React from 'react'
import { ConfirmationDialog } from './ConfirmationDialog'
import { Undo2 } from 'lucide-react'

export interface DiscardConfirmationDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  targetName?: string
  title?: React.ReactNode
  description?: React.ReactNode
  confirmText?: string
  cancelText?: string
  isLoading?: boolean
  loadingText?: string
  icon?: React.ReactNode
}

export const DiscardConfirmationDialog: React.FC<DiscardConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  targetName,
  title = 'Discard Unsaved Changes?',
  description,
  confirmText = 'Discard Changes',
  cancelText = 'Continue Editing',
  isLoading = false,
  loadingText = 'Discarding...',
  icon,
}) => {
  const resolvedDescription =
    description ?? (
      <>
        You have unsaved changes{targetName ? ` in ${targetName}` : ''}. If you
        leave now, all modifications will be permanently lost.
      </>
    )

  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={title}
      description={resolvedDescription}
      confirmText={confirmText}
      cancelText={cancelText}
      variant="warning"
      icon={icon || <Undo2 className="h-5 w-5" />}
      isLoading={isLoading}
      loadingText={loadingText}
      confirmButtonVariant="destructive"
    />
  )
}

export default DiscardConfirmationDialog
