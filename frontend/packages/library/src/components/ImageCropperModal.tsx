import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type PointerEvent,
  type WheelEvent,
} from 'react'
import { Crop, RotateCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/Dialog'
import { ThemeButton } from './ThemeButton'
import { Spinner } from './primitives/Spinner'

export interface ImageCropperModalProps {
  open: boolean
  imageFile: File | null
  title?: string
  description?: string
  /** Width / Height ratio (e.g. 1 for square/round avatar, 3 for 1200x400 cover) */
  aspect?: number
  cropShape?: 'rect' | 'round'
  /** Exact exported cropped pixel width */
  outputWidth?: number
  /** Exact exported cropped pixel height (defaults to Math.round(outputWidth / aspect)) */
  outputHeight?: number
  outputMimeType?: 'image/webp' | 'image/jpeg' | 'image/png'
  quality?: number
  isSubmitting?: boolean
  onCancel: () => void
  onCropComplete: (croppedFile: File) => void | Promise<void>
}

interface ImageDimensions {
  width: number
  height: number
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

function buildCroppedFileName(originalName: string, mimeType: string): string {
  const base = originalName.replace(/\.[^.]+$/, '') || 'cropped-image'
  const ext =
    mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/jpeg'
        ? 'jpg'
        : 'webp'
  return `${base}-cropped.${ext}`
}

export const ImageCropperModal: FC<ImageCropperModalProps> = ({
  open,
  imageFile,
  title = 'Crop Image',
  description = 'Drag to reposition and zoom to frame only the area you want stored.',
  aspect = 1,
  cropShape = 'rect',
  outputWidth = 512,
  outputHeight,
  outputMimeType = 'image/webp',
  quality = 0.9,
  isSubmitting = false,
  onCancel,
  onCropComplete,
}) => {
  const safeAspect = aspect > 0 ? aspect : 1
  const targetWidth = Math.max(32, Math.round(outputWidth))
  const targetHeight = Math.max(
    32,
    Math.round(outputHeight ?? targetWidth / safeAspect)
  )

  const stageWrapRef = useRef<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const dragStartRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originOffsetX: number
    originOffsetY: number
  } | null>(null)

  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [naturalDims, setNaturalDims] = useState<ImageDimensions | null>(null)
  const [stageWidth, setStageWidth] = useState<number>(380)
  const [zoom, setZoom] = useState<number>(1)
  const [rotation, setRotation] = useState<number>(0)
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isExporting, setIsExporting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !imageFile) {
      setObjectUrl(null)
      setNaturalDims(null)
      return
    }
    const url = URL.createObjectURL(imageFile)
    setObjectUrl(url)
    setNaturalDims(null)
    setZoom(1)
    setRotation(0)
    setOffset({ x: 0, y: 0 })
    setErrorMsg(null)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [open, imageFile])

  useEffect(() => {
    if (!open) return
    const el = stageWrapRef.current
    if (!el) return
    const updateWidth = () => {
      const measured = el.clientWidth
      if (measured > 0) setStageWidth(measured)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [open])

  const cropBox = useMemo(() => {
    const preferredMax = safeAspect >= 2 ? 420 : 280
    const cropW = Math.max(180, Math.min(preferredMax, stageWidth - 16))
    const cropH = Math.max(96, Math.round(cropW / safeAspect))
    return { cropW, cropH }
  }, [safeAspect, stageWidth])

  const geometry = useMemo(() => {
    if (!naturalDims) {
      return {
        scale: 1,
        maxX: 0,
        maxY: 0,
        clampedX: 0,
        clampedY: 0,
      }
    }
    const isQuarterTurn = Math.abs(rotation % 180) === 90
    const rotW = isQuarterTurn ? naturalDims.height : naturalDims.width
    const rotH = isQuarterTurn ? naturalDims.width : naturalDims.height

    const baseScale = Math.max(cropBox.cropW / rotW, cropBox.cropH / rotH)
    const scale = baseScale * zoom
    const dispW = rotW * scale
    const dispH = rotH * scale

    const maxX = Math.max(0, (dispW - cropBox.cropW) / 2)
    const maxY = Math.max(0, (dispH - cropBox.cropH) / 2)

    return {
      scale,
      maxX,
      maxY,
      clampedX: clamp(offset.x, -maxX, maxX),
      clampedY: clamp(offset.y, -maxY, maxY),
    }
  }, [naturalDims, rotation, cropBox.cropW, cropBox.cropH, zoom, offset.x, offset.y])

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!naturalDims || isExporting || isSubmitting) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: geometry.clampedX,
      originOffsetY: geometry.clampedY,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    setOffset({
      x: clamp(drag.originOffsetX + dx, -geometry.maxX, geometry.maxX),
      y: clamp(drag.originOffsetY + dy, -geometry.maxY, geometry.maxY),
    })
  }

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null
    }
  }

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!naturalDims || isExporting || isSubmitting) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.1 : -0.1
    setZoom((prev) => Number(clamp(prev + delta, 1, 3).toFixed(2)))
  }

  const handleReset = () => {
    setZoom(1)
    setRotation(0)
    setOffset({ x: 0, y: 0 })
    setErrorMsg(null)
  }

  const exportCroppedFile = useCallback(async () => {
    const img = imgRef.current
    if (!img || !imageFile || !naturalDims) return

    setIsExporting(true)
    setErrorMsg(null)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = targetWidth
      canvas.height = targetHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Could not initialize image cropper canvas.')
      }

      const ratioX = targetWidth / cropBox.cropW
      const ratioY = targetHeight / cropBox.cropH

      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.translate(
        targetWidth / 2 + geometry.clampedX * ratioX,
        targetHeight / 2 + geometry.clampedY * ratioY
      )
      ctx.rotate((rotation * Math.PI) / 180)
      ctx.scale(geometry.scale * ratioX, geometry.scale * ratioY)
      ctx.drawImage(img, -naturalDims.width / 2, -naturalDims.height / 2)
      ctx.restore()

      const toBlob = (mime: string) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality))

      let finalMime = outputMimeType
      let blob = await toBlob(finalMime)
      if (!blob && finalMime !== 'image/jpeg') {
        finalMime = 'image/jpeg'
        blob = await toBlob(finalMime)
      }
      if (!blob) {
        throw new Error('Failed to encode cropped image.')
      }

      const croppedFile = new File(
        [blob],
        buildCroppedFileName(imageFile.name, finalMime),
        { type: finalMime }
      )
      await onCropComplete(croppedFile)
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to crop the selected image.'
      )
    } finally {
      setIsExporting(false)
    }
  }, [
    imageFile,
    naturalDims,
    targetWidth,
    targetHeight,
    cropBox.cropW,
    cropBox.cropH,
    geometry.clampedX,
    geometry.clampedY,
    geometry.scale,
    rotation,
    outputMimeType,
    quality,
    onCropComplete,
  ])

  const busy = isExporting || isSubmitting

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) onCancel()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <div ref={stageWrapRef} className="space-y-4">
            {errorMsg && (
              <div className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-xs font-medium text-destructive">
                {errorMsg}
              </div>
            )}

            {/* Interactive Crop Viewport */}
            <div className="w-full rounded-2xl bg-muted/60 border border-border p-2 flex flex-col items-center justify-center gap-2">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                style={{
                  width: cropBox.cropW,
                  height: cropBox.cropH,
                }}
                className={`relative overflow-hidden select-none touch-none border-2 border-primary bg-background cursor-grab active:cursor-grabbing ${
                  cropShape === 'round' ? 'rounded-full' : 'rounded-xl'
                }`}
              >
                {objectUrl && (
                  <img
                    ref={imgRef}
                    src={objectUrl}
                    alt="Crop preview"
                    draggable={false}
                    onLoad={(e) => {
                      const el = e.currentTarget
                      setNaturalDims({
                        width: el.naturalWidth || 1,
                        height: el.naturalHeight || 1,
                      })
                    }}
                    style={{
                      width: naturalDims?.width ?? 'auto',
                      height: naturalDims?.height ?? 'auto',
                      maxWidth: 'none',
                      maxHeight: 'none',
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transformOrigin: 'center center',
                      transform: `translate(-50%, -50%) translate(${geometry.clampedX}px, ${geometry.clampedY}px) rotate(${rotation}deg) scale(${geometry.scale})`,
                    }}
                  />
                )}

                {!naturalDims && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                    <Spinner size="md" />
                  </div>
                )}

                {/* Rule-of-thirds visual crop grid */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 border border-primary/30"
                >
                  <div className="absolute inset-y-0 left-1/3 w-px bg-primary/25" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-primary/25" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-primary/25" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-primary/25" />
                </div>
              </div>

              <div className="text-[11px] font-medium text-muted-foreground">
                Cropped Output: {targetWidth} × {targetHeight} px • Drag to pan, scroll to zoom
              </div>
            </div>

            {/* Zoom & Rotate Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                <button
                  type="button"
                  disabled={busy || zoom <= 1}
                  onClick={() => setZoom((z) => Number(clamp(z - 0.15, 1, 3).toFixed(2)))}
                  aria-label="Zoom out"
                  className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center text-foreground disabled:opacity-40"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  aria-label="Zoom level"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  disabled={busy}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 accent-primary cursor-pointer"
                />
                <button
                  type="button"
                  disabled={busy || zoom >= 3}
                  onClick={() => setZoom((z) => Number(clamp(z + 0.15, 1, 3).toFixed(2)))}
                  aria-label="Zoom in"
                  className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center text-foreground disabled:opacity-40"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setRotation((r) => (r + 90) % 360)
                    setOffset({ x: 0, y: 0 })
                  }}
                >
                  Rotate
                </ThemeButton>
                <ThemeButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={handleReset}
                >
                  Reset
                </ThemeButton>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-5">
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onCancel}
            >
              Cancel
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              disabled={!naturalDims || busy}
              isLoading={busy}
              loadingText="Cropping & Saving..."
              leftIcon={<Crop className="h-3.5 w-3.5" />}
              onClick={() => void exportCroppedFile()}
            >
              Crop & Save Image
            </ThemeButton>
          </DialogFooter>
        </DialogContent>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
