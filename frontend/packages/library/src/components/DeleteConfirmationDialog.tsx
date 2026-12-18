import * as React from 'react'
import { ConfirmationDialog } from './ConfirmationDialog'
import { Trash2 } from 'lucide-react'

export interface DeleteConfirmationDialogProps {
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

export const DeleteConfirmationDialog: React.FC<DeleteConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  itemName,
  itemType = 'item',
  title,
  description,
  confirmText = 'Delete Permanently',
  cancelText = 'Cancel',
  isLoading = false,
  loadingText = 'Deleting...',
  icon,
}) => {
  const resolvedTitle =
    title ?? (itemName ? `Delete "${itemName}"` : `Delete ${itemType}`)

  const resolvedDescription =
    description ?? (
      <>
        Are you sure you want to permanently delete{' '}
        {itemName ? (
          <strong className="text-foreground font-semibold">"{itemName}"</strong>
        ) : (
          `this ${itemType}`
        )}
        ? This action cannot be undone and will permanently erase all associated
        content and indexed vector records.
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
      variant="danger"
      icon={icon || <Trash2 className="h-5 w-5" />}
      isLoading={isLoading}
      loadingText={loadingText}
      confirmButtonVariant="destructive"
    />
  )
}

export default DeleteConfirmationDialog
