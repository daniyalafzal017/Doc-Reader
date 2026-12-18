import type { FC } from 'react'
import {
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
} from 'lucide-react'

interface AssistantFileIconProps {
  extension?: string
  fileCategory?: string
  className?: string
}

export const AssistantFileIcon: FC<AssistantFileIconProps> = ({
  extension,
  fileCategory,
  className = 'h-4 w-4 text-primary shrink-0',
}) => {
  const ext = (extension || '').toLowerCase()
  if (
    fileCategory === 'image' ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)
  ) {
    return <ImageIcon className={className} />
  }
  if (
    fileCategory === 'video' ||
    ['mp4', 'webm', 'mov', 'mkv'].includes(ext)
  ) {
    return <Film className={className} />
  }
  if (
    fileCategory === 'spreadsheet' ||
    ['xlsx', 'xls', 'csv', 'ods'].includes(ext)
  ) {
    return <FileSpreadsheet className={className} />
  }
  return <FileText className={className} />
}
