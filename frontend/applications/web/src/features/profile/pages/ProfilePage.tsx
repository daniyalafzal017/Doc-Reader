import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FC,
  type FormEvent,
} from 'react'
import {
  Building2,
  Camera,
  CheckCircle2,
  FileText,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  Phone,
  Save,
  Trash2,
  User,
} from 'lucide-react'
import {
  FileViewerModal,
  ImageCropperModal,
  RoleBadge,
  Spinner,
  Textarea,
  ThemeAvatar,
  ThemeButton,
  ThemeInput,
  type FileViewerFile,
} from '@packages/library'
import { formatBytes } from '../../../types/models'
import { useProfile } from '../hooks/useProfile'

export const ProfilePage: FC = () => {
  const {
    profile,
    isLoading,
    updateProfile,
    isUpdating,
    uploadAvatar,
    isUploadingAvatar,
    removeAvatar,
    isRemovingAvatar,
    uploadCover,
    isUploadingCover,
    removeCover,
    isRemovingCover,
  } = useProfile()

  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const coverInputRef = useRef<HTMLInputElement | null>(null)

  const [name, setName] = useState('')
  const [designation, setDesignation] = useState('')
  const [department, setDepartment] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [bio, setBio] = useState('')

  const [previewImage, setPreviewImage] = useState<FileViewerFile | null>(null)
  const [cropTarget, setCropTarget] = useState<{
    kind: 'avatar' | 'cover'
    file: File
  } | null>(null)
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    if (!profile) return
    setName(profile.name || '')
    setDesignation(profile.designation || '')
    setDepartment(profile.department || '')
    setPhone(profile.phone || '')
    setLocation(profile.location || '')
    setBio(profile.bio || '')
  }, [profile])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setStatusBanner(null)
    if (!name.trim()) {
      setStatusBanner({ type: 'error', text: 'Full name is required.' })
      return
    }
    try {
      await updateProfile({
        name: name.trim(),
        designation: designation.trim(),
        department: department.trim(),
        phone: phone.trim(),
        location: location.trim(),
        bio: bio.trim(),
      })
      setStatusBanner({
        type: 'success',
        text: 'Profile updated successfully.',
      })
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update profile.',
      })
    }
  }

  const handleAvatarSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setStatusBanner(null)
    setCropTarget({ kind: 'avatar', file })
  }

  const handleCoverSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setStatusBanner(null)
    setCropTarget({ kind: 'cover', file })
  }

  const handleConfirmCroppedImage = async (croppedFile: File) => {
    if (!cropTarget) return
    const currentKind = cropTarget.kind
    setStatusBanner(null)
    try {
      if (currentKind === 'avatar') {
        await uploadAvatar(croppedFile)
        setStatusBanner({
          type: 'success',
          text: 'Cropped profile photo saved to Neon Object Storage.',
        })
      } else {
        await uploadCover(croppedFile)
        setStatusBanner({
          type: 'success',
          text: 'Cropped cover banner saved to Neon Object Storage.',
        })
      }
      setCropTarget(null)
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : `Failed to upload cropped ${currentKind}.`,
      })
    }
  }

  const handleRemoveAvatar = async () => {
    setStatusBanner(null)
    try {
      await removeAvatar()
      setStatusBanner({ type: 'success', text: 'Profile photo removed.' })
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove profile photo.',
      })
    }
  }

  const handleRemoveCover = async () => {
    setStatusBanner(null)
    try {
      await removeCover()
      setStatusBanner({ type: 'success', text: 'Cover image removed.' })
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove cover image.',
      })
    }
  }

  if (isLoading && !profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card">
        <User className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
        <h2 className="text-base font-bold text-foreground">Profile unavailable</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Sign in again to view and update your profile details.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300 max-w-5xl">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleAvatarSelected(e)}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleCoverSelected(e)}
      />

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
            statusBanner.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="hover:underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Cover Banner + Overlapping Avatar Header Card */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="relative h-40 sm:h-52 w-full bg-muted overflow-hidden group">
          {profile.coverImage ? (
            <img
              src={profile.coverImage}
              alt={`${profile.name} cover`}
              onClick={() =>
                setPreviewImage({
                  id: `${profile.id}-cover`,
                  name: `${profile.name} — Cover Image`,
                  url: profile.coverImage,
                  mimeType: 'image/png',
                })
              }
              className="h-full w-full object-cover cursor-pointer"
            />
          ) : (
            <div className="h-full w-full bg-primary/10 flex flex-col items-center justify-center text-muted-foreground gap-1.5">
              <ImageIcon className="h-8 w-8 opacity-40" />
              <span className="text-xs font-medium">No cover image set</span>
            </div>
          )}

          <div className="absolute top-3 right-3 flex flex-wrap items-center gap-2">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              className="bg-background/90 backdrop-blur-sm h-8 text-xs"
              isLoading={isUploadingCover}
              loadingText="Uploading..."
              leftIcon={<Camera className="h-3.5 w-3.5" />}
              onClick={() => coverInputRef.current?.click()}
            >
              Change Cover
            </ThemeButton>
            {profile.coverImage && (
              <ThemeButton
                type="button"
                variant="destructive"
                size="sm"
                className="h-8 text-xs"
                isLoading={isRemovingCover}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => void handleRemoveCover()}
              >
                Remove
              </ThemeButton>
            )}
          </div>
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="relative w-fit">
                <div
                  onClick={() =>
                    profile.avatar &&
                    setPreviewImage({
                      id: `${profile.id}-avatar`,
                      name: `${profile.name} — Profile Photo`,
                      url: profile.avatar,
                      mimeType: 'image/png',
                    })
                  }
                  className={profile.avatar ? 'cursor-pointer' : undefined}
                  title={profile.avatar ? 'Click to preview full photo' : undefined}
                >
                  <ThemeAvatar
                    src={profile.avatar}
                    name={profile.name}
                    size="2xl"
                    className="h-24 w-24 sm:h-28 sm:w-28 text-2xl ring-4 ring-card shadow-md"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-primary text-primary-foreground border-2 border-card flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity"
                  title="Upload new profile photo"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1 pt-2 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
                    {profile.name}
                  </h1>
                  <RoleBadge role={profile.role} size="sm" />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {profile.email}
                  </span>
                  {(profile.designation || profile.department) && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" />
                      {[profile.designation, profile.department].filter(Boolean).join(' • ')}
                    </span>
                  )}
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {profile.location}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                isLoading={isUploadingAvatar}
                loadingText="Uploading..."
                leftIcon={<Camera className="h-3.5 w-3.5" />}
                onClick={() => avatarInputRef.current?.click()}
              >
                Upload Photo
              </ThemeButton>
              {profile.avatar && (
                <ThemeButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10"
                  isLoading={isRemovingAvatar}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleRemoveAvatar()}
                >
                  Remove Photo
                </ThemeButton>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Activity Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Workspaces</span>
            <Layers className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.workspacesCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Active memberships</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Folders</span>
            <Folder className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.foldersCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Accessible folders</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Files Authored</span>
            <FileText className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.documentsCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Uploaded documents</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Storage Authored</span>
            <HardDrive className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {formatBytes(profile.stats?.storageUsedBytes ?? 0)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Stored in Neon S3</div>
        </div>
      </div>

      {/* Profile Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-border bg-card p-6 space-y-6 shadow-xs"
      >
        <div>
          <h2 className="text-base font-bold text-foreground">Personal Details</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Information displayed to collaborators across workspaces and folders.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ThemeInput
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            required
          />
          <ThemeInput
            label="Email Address"
            value={profile.email}
            disabled
          />
          <ThemeInput
            label="Designation / Title"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="e.g. Principal Engineer"
          />
          <ThemeInput
            label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Platform Architecture"
          />
          <ThemeInput
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            leftIcon={<Phone className="h-3.5 w-3.5" />}
            placeholder="+1 (555) 000-0000"
          />
          <ThemeInput
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            leftIcon={<MapPin className="h-3.5 w-3.5" />}
            placeholder="San Francisco, CA"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground block">
            Bio & About
          </label>
          <Textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Write a short bio about your role and focus areas..."
            className="w-full text-xs"
          />
          <p className="text-[11px] text-muted-foreground text-right">
            {bio.length}/500 characters
          </p>
        </div>

        <div className="flex justify-end pt-2 border-t border-border/50">
          <ThemeButton
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isUpdating}
            loadingText="Saving..."
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save Profile
          </ThemeButton>
        </div>
      </form>

      {/* Reusable Image Preview Modal */}
      {previewImage && (
        <FileViewerModal
          isOpen={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          file={previewImage}
        />
      )}

      {/* Reusable Image Cropper Modal (stores ONLY cropped dimensions) */}
      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === 'avatar'
            ? 'Crop Profile Photo'
            : 'Crop Cover Banner'
        }
        description={
          cropTarget?.kind === 'avatar'
            ? 'Frame your 512×512 square avatar. Only the cropped dimensions will be stored.'
            : 'Frame your 1200×400 widescreen cover banner. Only the cropped dimensions will be stored.'
        }
        aspect={cropTarget?.kind === 'cover' ? 3 : 1}
        cropShape={cropTarget?.kind === 'avatar' ? 'round' : 'rect'}
        outputWidth={cropTarget?.kind === 'cover' ? 1200 : 512}
        outputHeight={cropTarget?.kind === 'cover' ? 400 : 512}
        isSubmitting={isUploadingAvatar || isUploadingCover}
        onCancel={() => setCropTarget(null)}
        onCropComplete={handleConfirmCroppedImage}
      />
    </div>
  )
}
