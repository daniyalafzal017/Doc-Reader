import { useRef, useState, type ChangeEvent, type DragEvent, type FC } from 'react'
import {
  Camera,
  Folder,
  Image as ImageIcon,
  Layers,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { ImageCropperModal, Spinner } from '@packages/library'

export interface EntityMediaPickerProps {
  entityType?: 'workspace' | 'folder'
  previewTitle?: string
  previewSubtitle?: string
  avatarPreviewUrl: string | null
  bannerPreviewUrl: string | null
  onChangeAvatar: (croppedFile: File | null, previewUrl: string | null) => void
  onChangeBanner: (croppedFile: File | null, previewUrl: string | null) => void
  /** Optional direct handlers for edit modals that upload/delete immediately on crop/remove */
  onImmediateAvatarUpload?: (croppedFile: File) => Promise<void>
  onImmediateBannerUpload?: (croppedFile: File) => Promise<void>
  onImmediateAvatarRemove?: () => Promise<void>
  onImmediateBannerRemove?: () => Promise<void>
  isBusyAvatar?: boolean
  isBusyBanner?: boolean
}

export const EntityMediaPicker: FC<EntityMediaPickerProps> = ({
  entityType = 'workspace',
  previewTitle,
  previewSubtitle,
  avatarPreviewUrl,
  bannerPreviewUrl,
  onChangeAvatar,
  onChangeBanner,
  onImmediateAvatarUpload,
  onImmediateBannerUpload,
  onImmediateAvatarRemove,
  onImmediateBannerRemove,
  isBusyAvatar = false,
  isBusyBanner = false,
}) => {
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)
  const [isDraggingBanner, setIsDraggingBanner] = useState(false)
  const [isDraggingAvatar, setIsDraggingAvatar] = useState(false)
  const [cropTarget, setCropTarget] = useState<{
    kind: 'avatar' | 'banner'
    file: File
  } | null>(null)

  const entityLabel = entityType === 'folder' ? 'Folder' : 'Workspace'
  const fallbackTitle =
    entityType === 'folder' ? 'Untitled Folder' : 'Untitled Workspace'

  const openCropper = (kind: 'avatar' | 'banner', file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    setCropTarget({ kind, file })
  }

  const handlePicked =
    (kind: 'avatar' | 'banner') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      openCropper(kind, file)
    }

  const handleDrop =
    (kind: 'avatar' | 'banner') => (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.stopPropagation()
      if (kind === 'banner') setIsDraggingBanner(false)
      else setIsDraggingAvatar(false)
      const file = e.dataTransfer.files?.[0]
      openCropper(kind, file)
    }

  const handleClearAvatar = () => {
    if (onImmediateAvatarRemove) {
      void onImmediateAvatarRemove()
      return
    }
    if (avatarPreviewUrl && avatarPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreviewUrl)
    }
    onChangeAvatar(null, null)
  }

  const handleClearBanner = () => {
    if (onImmediateBannerRemove) {
      void onImmediateBannerRemove()
      return
    }
    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl)
    }
    onChangeBanner(null, null)
  }

  return (
    <div className="space-y-1">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePicked('avatar')}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePicked('banner')}
      />

      {/* Live Preview Card */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        {/* Interactive Cover Banner Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => bannerInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              bannerInputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingBanner(true)
          }}
          onDragLeave={() => setIsDraggingBanner(false)}
          onDrop={handleDrop('banner')}
          className={`relative h-32 sm:h-36 w-full overflow-hidden group cursor-pointer transition-all border-b border-border/60 ${
            isDraggingBanner
              ? 'ring-2 ring-inset ring-primary bg-primary/15'
              : 'bg-gradient-to-br from-primary/15 via-accent/10 to-muted/60'
          }`}
          aria-label={`Upload ${entityLabel.toLowerCase()} cover banner`}
        >
          {bannerPreviewUrl ? (
            <>
              <img
                src={bannerPreviewUrl}
                alt={`${entityLabel} cover preview`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-card/95 text-foreground shadow-md">
                  <Camera className="h-3.5 w-3.5 text-primary" />
                  Replace Cover
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleClearBanner()
                  }}
                  aria-label="Remove cover banner"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-destructive text-destructive-foreground shadow-md hover:opacity-90"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </>
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 px-4 text-center">
              <div className="h-10 w-10 rounded-2xl bg-card/85 backdrop-blur-sm border border-border/70 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                {isBusyBanner ? (
                  <Spinner size="sm" />
                ) : (
                  <UploadCloud className="h-5 w-5 text-primary" />
                )}
              </div>
              <div className="text-xs font-semibold text-foreground">
                Upload {entityLabel} Cover Banner
              </div>
              <div className="text-[11px] text-muted-foreground">
                Drag &amp; drop or click • Auto-cropped to 1200×400
              </div>
            </div>
          )}

          {isBusyBanner && bannerPreviewUrl && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-xs flex items-center justify-center">
              <Spinner size="md" />
            </div>
          )}
        </div>

        {/* Overlapping Avatar Picker + Live Identity Preview */}
        <div className="px-4 pb-4 pt-0 flex items-end justify-between gap-3">
          <div className="flex items-end gap-3.5 min-w-0">
            <div
              role="button"
              tabIndex={0}
              onClick={() => avatarInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  avatarInputRef.current?.click()
                }
              }}
              onDragOver={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setIsDraggingAvatar(true)
              }}
              onDragLeave={() => setIsDraggingAvatar(false)}
              onDrop={handleDrop('avatar')}
              aria-label={`Upload ${entityLabel.toLowerCase()} image`}
              title={`Click or drag to upload ${entityLabel.toLowerCase()} image (512×512)`}
              className={`-mt-9 relative z-10 h-18 w-18 sm:h-20 sm:w-20 rounded-2xl border-4 border-card bg-card shadow-lg overflow-hidden shrink-0 group/avatar cursor-pointer transition-all ${
                isDraggingAvatar ? 'ring-2 ring-primary' : ''
              }`}
            >
              {avatarPreviewUrl ? (
                <img
                  src={avatarPreviewUrl}
                  alt={`${entityLabel} icon preview`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-primary to-primary-hover text-primary-foreground flex items-center justify-center">
                  {entityType === 'folder' ? (
                    <Folder className="h-7 w-7" />
                  ) : (
                    <Layers className="h-7 w-7" />
                  )}
                </div>
              )}

              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center text-white">
                {isBusyAvatar ? <Spinner size="sm" /> : <Camera className="h-4 w-4" />}
              </div>

              {!isBusyAvatar && (
                <span className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-card border border-border text-foreground flex items-center justify-center shadow-xs group-hover/avatar:opacity-0 transition-opacity">
                  <Camera className="h-2.5 w-2.5 text-primary" />
                </span>
              )}
            </div>

            <div className="min-w-0 pb-0.5 pt-2">
              <div className="text-sm font-bold text-foreground truncate">
                {previewTitle?.trim() || fallbackTitle}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {previewSubtitle && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                    {previewSubtitle}
                  </span>
                )}
                <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                  <ImageIcon className="h-2.5 w-2.5" />
                  512×512 icon • 1200×400 banner
                </span>
              </div>
            </div>
          </div>

          {avatarPreviewUrl && (
            <button
              type="button"
              onClick={handleClearAvatar}
              title={`Remove ${entityLabel.toLowerCase()} image`}
              aria-label={`Remove ${entityLabel.toLowerCase()} image`}
              className="mb-0.5 h-7 px-2 rounded-lg border border-border text-[11px] font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/5 inline-flex items-center gap-1 transition-colors shrink-0"
            >
              <X className="h-3 w-3" />
              <span className="hidden sm:inline">Clear icon</span>
            </button>
          )}
        </div>
      </div>

      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === 'avatar'
            ? `Crop ${entityLabel} Icon`
            : `Crop ${entityLabel} Cover Banner`
        }
        description={
          cropTarget?.kind === 'avatar'
            ? `Frame your 512×512 ${entityLabel.toLowerCase()} icon. Only the cropped dimensions will be stored.`
            : `Frame your 1200×400 widescreen ${entityLabel.toLowerCase()} banner. Only the cropped dimensions will be stored.`
        }
        aspect={cropTarget?.kind === 'banner' ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.kind === 'banner' ? 1200 : 512}
        outputHeight={cropTarget?.kind === 'banner' ? 400 : 512}
        isSubmitting={
          cropTarget?.kind === 'avatar' ? isBusyAvatar : isBusyBanner
        }
        onCancel={() => setCropTarget(null)}
        onCropComplete={async (croppedFile) => {
          if (!cropTarget) return
          const kind = cropTarget.kind
          if (kind === 'avatar' && onImmediateAvatarUpload) {
            await onImmediateAvatarUpload(croppedFile)
            setCropTarget(null)
            return
          }
          if (kind === 'banner' && onImmediateBannerUpload) {
            await onImmediateBannerUpload(croppedFile)
            setCropTarget(null)
            return
          }
          const preview = URL.createObjectURL(croppedFile)
          if (kind === 'avatar') {
            if (avatarPreviewUrl && avatarPreviewUrl.startsWith('blob:')) {
              URL.revokeObjectURL(avatarPreviewUrl)
            }
            onChangeAvatar(croppedFile, preview)
          } else {
            if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
              URL.revokeObjectURL(bannerPreviewUrl)
            }
            onChangeBanner(croppedFile, preview)
          }
          setCropTarget(null)
        }}
      />
    </div>
  )
}

export const WorkspaceMediaPickerFields = EntityMediaPicker
export default EntityMediaPicker
