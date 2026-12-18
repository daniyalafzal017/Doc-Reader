import { useRef, useState, type ChangeEvent, type FC } from 'react'
import { Camera, Image as ImageIcon, Layers, X } from 'lucide-react'
import { ImageCropperModal, ThemeButton } from '@packages/library'

interface WorkspaceMediaPickerFieldsProps {
  avatarPreviewUrl: string | null
  bannerPreviewUrl: string | null
  onChangeAvatar: (croppedFile: File | null, previewUrl: string | null) => void
  onChangeBanner: (croppedFile: File | null, previewUrl: string | null) => void
}

export const WorkspaceMediaPickerFields: FC<WorkspaceMediaPickerFieldsProps> = ({
  avatarPreviewUrl,
  bannerPreviewUrl,
  onChangeAvatar,
  onChangeBanner,
}) => {
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)
  const [cropTarget, setCropTarget] = useState<{
    kind: 'avatar' | 'banner'
    file: File
  } | null>(null)

  const handlePicked =
    (kind: 'avatar' | 'banner') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (file) setCropTarget({ kind, file })
    }

  const handleClearAvatar = () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl)
    onChangeAvatar(null, null)
  }

  const handleClearBanner = () => {
    if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl)
    onChangeBanner(null, null)
  }

  return (
    <div className="space-y-2.5">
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

      {/* Workspace Image (512x512) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
            {avatarPreviewUrl ? (
              <img
                src={avatarPreviewUrl}
                alt="Workspace emblem preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <Layers className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground">
              Workspace Image (Optional)
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              Cropped to 512×512 before upload
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {avatarPreviewUrl && (
            <button
              type="button"
              onClick={handleClearAvatar}
              aria-label="Clear workspace image"
              className="h-8 w-8 rounded-lg border border-border text-muted-foreground hover:text-destructive flex items-center justify-center"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Camera className="h-3.5 w-3.5" />}
            onClick={() => avatarInputRef.current?.click()}
          >
            {avatarPreviewUrl ? 'Change' : 'Choose'}
          </ThemeButton>
        </div>
      </div>

      {/* Workspace Banner (1200x400) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-20 rounded-lg border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
            {bannerPreviewUrl ? (
              <img
                src={bannerPreviewUrl}
                alt="Workspace banner preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground">
              Workspace Banner (Optional)
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              Cropped to 1200×400 cover before upload
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {bannerPreviewUrl && (
            <button
              type="button"
              onClick={handleClearBanner}
              aria-label="Clear workspace banner"
              className="h-8 w-8 rounded-lg border border-border text-muted-foreground hover:text-destructive flex items-center justify-center"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ImageIcon className="h-3.5 w-3.5" />}
            onClick={() => bannerInputRef.current?.click()}
          >
            {bannerPreviewUrl ? 'Change' : 'Choose'}
          </ThemeButton>
        </div>
      </div>

      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === 'avatar'
            ? 'Crop Workspace Image'
            : 'Crop Workspace Banner'
        }
        description={
          cropTarget?.kind === 'avatar'
            ? 'Frame your 512×512 workspace emblem. Only the cropped dimensions will be stored.'
            : 'Frame your 1200×400 widescreen workspace banner. Only the cropped dimensions will be stored.'
        }
        aspect={cropTarget?.kind === 'banner' ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.kind === 'banner' ? 1200 : 512}
        outputHeight={cropTarget?.kind === 'banner' ? 400 : 512}
        onCancel={() => setCropTarget(null)}
        onCropComplete={(croppedFile) => {
          if (!cropTarget) return
          const preview = URL.createObjectURL(croppedFile)
          if (cropTarget.kind === 'avatar') {
            if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl)
            onChangeAvatar(croppedFile, preview)
          } else {
            if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl)
            onChangeBanner(croppedFile, preview)
          }
          setCropTarget(null)
        }}
      />
    </div>
  )
}
