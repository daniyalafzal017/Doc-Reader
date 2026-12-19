import type { FC, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Home } from 'lucide-react'
import {
  NotFoundState,
  type NotFoundResourceType,
} from '@packages/library'

export interface NotFoundPageProps {
  resource?: NotFoundResourceType
  code?: string
  title?: string
  description?: string
  hint?: string
  icon?: ReactNode
  backTo?: string
  backLabel?: string
  showGoBack?: boolean
  primaryTo?: string
  primaryLabel?: string
  fullScreen?: boolean
  className?: string
}

export const NotFoundPage: FC<NotFoundPageProps> = ({
  resource = 'page',
  code = '404',
  title,
  description,
  hint,
  icon,
  backTo,
  backLabel = 'Go Back',
  showGoBack = true,
  primaryTo = '/',
  primaryLabel = 'Go Home',
  fullScreen = false,
  className,
}) => {
  const navigate = useNavigate()

  const handleBack = () => {
    if (backTo) {
      navigate(backTo)
    } else {
      navigate(-1)
    }
  }

  return (
    <NotFoundState
      resource={resource}
      code={code}
      title={title}
      description={description}
      hint={hint}
      icon={icon}
      fullScreen={fullScreen}
      className={className}
      secondaryAction={
        showGoBack
          ? {
              label: backLabel,
              icon: <ArrowLeft className="h-3.5 w-3.5" />,
              onClick: handleBack,
            }
          : undefined
      }
      primaryAction={{
        label: primaryLabel,
        icon: <Home className="h-3.5 w-3.5" />,
        onClick: () => navigate(primaryTo),
      }}
    />
  )
}

export default NotFoundPage
