import * as React from 'react'
import { ConfirmationDialog } from './ConfirmationDialog'
import { LogOut } from 'lucide-react'

export interface LogoutConfirmationDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  userName?: string
  userEmail?: string
  title?: React.ReactNode
  description?: React.ReactNode
  confirmText?: string
  cancelText?: string
  isLoading?: boolean
  loadingText?: string
  icon?: React.ReactNode
}

export const LogoutConfirmationDialog: React.FC<LogoutConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  userName,
  userEmail,
  title = 'Sign Out of Intelli Docs',
  description,
  confirmText = 'Sign Out',
  cancelText = 'Stay Signed In',
  isLoading = false,
  loadingText = 'Signing out...',
  icon,
}) => {
  const resolvedDescription =
    description ?? (
      <>
        Are you sure you want to end your active session
        {userName ? (
          <>
            {' '}
            for <strong className="text-foreground font-semibold">{userName}</strong>
            {userEmail ? ` (${userEmail})` : ''}
          </>
        ) : (
          ''
        )}
        ? You will need your credentials to log back into your workspace.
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
      variant="danger"
      icon={icon || <LogOut className="h-5 w-5" />}
      isLoading={isLoading}
      loadingText={loadingText}
      confirmButtonVariant="destructive"
    />
  )
}

export default LogoutConfirmationDialog
