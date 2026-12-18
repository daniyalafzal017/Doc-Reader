import { Avatar as RadixAvatar } from "radix-ui";
import {
  File,
  FileVideo,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Play,
  Presentation,
  Archive,
  AudioLines,
  BookOpen,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  audioFileExtentions,
  wordFileExtentions,
  powerPointFileExtentions,
  ebookFileExtentions,
  videoFileExtentions,
  imageFileExtentions,
  pdfFileExtentions,
  excelFileExtentions,
  zipFileExtentions,
  textFileExtentions,
} from "../../utils/fileExtensions.constants";
import { twMerge } from "tailwind-merge";

export type MediaThumbnailProps = {
  fileExtension: string;
  url?: string;
  // NOTE: typed this way so we must explicitly pass undefined if we don't have a poster or shortClip.
  poster?: string | undefined;
  shortClip?: string | undefined;
  className?: string;
};

export function MediaThumbnail(props: Readonly<MediaThumbnailProps>) {
  const { fileExtension, url, poster, shortClip, className } = props;

  const ext = normalizeExt(fileExtension);

  if (imageFileExtentions.includes(ext)) {
    return <ImageThumbnail url={url || poster || ""} ext={ext} className={className} />;
  }

  if (videoFileExtentions.all.includes(ext)) {
    return <VideoThumbnail ext={ext} poster={poster} shortClip={shortClip} className={className} />;
  }

  if (audioFileExtentions.all.includes(ext)) {
    return <AudioThumbnail ext={ext} shortClip={shortClip} className={className} />;
  }

  if (
    pdfFileExtentions.includes(ext) ||
    wordFileExtentions.includes(ext) ||
    textFileExtentions.includes(ext)
  ) {
    return (
      <DocumentThumbnail
        ext={ext}
        icon={<FileText size={40} />}
        poster={poster}
        className={className}
      />
    );
  }

  if (excelFileExtentions.includes(ext)) {
    return (
      <DocumentThumbnail
        ext={ext}
        icon={<FileSpreadsheet size={40} />}
        poster={poster}
        className={className}
      />
    );
  }

  if (powerPointFileExtentions.includes(ext)) {
    return (
      <DocumentThumbnail
        ext={ext}
        icon={<Presentation size={40} />}
        poster={poster}
        className={className}
      />
    );
  }

  if (ebookFileExtentions.includes(ext)) {
    return (
      <DocumentThumbnail
        ext={ext}
        icon={<BookOpen size={40} />}
        poster={poster}
        className={className}
      />
    );
  }

  if (zipFileExtentions.includes(ext)) {
    return <ArchiveThumbnail ext={ext} className={className} />;
  }

  return <UnknownThumbnail ext={ext} className={className} />;
}

// ─── Image ─────────────────────────────────────────────────────────────

function ImageThumbnail({ url, ext, className }: { url: string; ext: string; className?: string }) {
  return (
    <Wrapper className={className}>
      <RadixAvatar.Root className="w-full h-full">
        <RadixAvatar.Image
          src={url}
          alt="thumbnail"
          className="w-full h-full object-cover"
        />
        <RadixAvatar.Fallback
          className={twMerge(
            "w-full h-full bg-card text-card-foreground",
            "flex items-center justify-center",
          )}
        >
          <ImageIcon size={40} />
        </RadixAvatar.Fallback>
      </RadixAvatar.Root>
      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Video ─────────────────────────────────────────────────────────────

function VideoThumbnail({
  ext,
  poster,
  shortClip,
  className,
}: Readonly<{
  ext: string;
  poster?: string;
  shortClip?: string;
  className?: string;
}>) {
  const isPlayable = videoFileExtentions.browserPlayable.includes(ext);
  const canHoverPlay = isPlayable && shortClip !== undefined;
  const [isHovering, setIsHovering] = useState(false);

  if (!isPlayable) {
    return (
      <Wrapper className={className}>
        <IconThumbnail icon={<FileVideo size={40} />} />
        <ExtensionBadge ext={ext} />
      </Wrapper>
    );
  }

  if (!poster && !shortClip) {
    return (
      <Wrapper className={className}>
        <IconThumbnail icon={<FileVideo size={40} />} />
        <ExtensionBadge ext={ext} />
      </Wrapper>
    );
  }

  return (
    <Wrapper
      className={className}
      onMouseEnter={() => canHoverPlay && setIsHovering(true)}
      onMouseLeave={() => canHoverPlay && setIsHovering(false)}
    >
      {isHovering && shortClip && (
        <video
          src={shortClip}
          className="w-full h-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          onError={() => setIsHovering(false)}
        />
      )}

      {!isHovering && poster && (
        <RadixAvatar.Root className="w-full h-full">
          <RadixAvatar.Image
            src={poster}
            alt="thumbnail"
            className="w-full h-full object-cover"
          />
          <RadixAvatar.Fallback className="w-full h-full bg-card text-card-foreground flex items-center justify-center">
            <FileVideo size={40} />
          </RadixAvatar.Fallback>
        </RadixAvatar.Root>
      )}

      {!isHovering && !poster && (
        <IconThumbnail icon={<FileVideo size={40} />} />
      )}

      {!isHovering && poster && canHoverPlay && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-black/40 rounded-full p-3">
            <Play size={24} className="text-white fill-white" />
          </div>
        </div>
      )}

      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Audio ─────────────────────────────────────────────────────────────

function AudioThumbnail({
  ext,
  shortClip,
  className,
}: {
  ext: string;
  shortClip?: string;
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canHoverPlay =
    audioFileExtentions.browserPlayable.includes(ext) &&
    shortClip !== undefined;

  function handleMouseEnter() {
    if (canHoverPlay && audioRef.current) {
      audioRef.current.play().catch(() => {});
    }
  }

  function handleMouseLeave() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }

  return (
    <Wrapper className={className} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <IconThumbnail icon={<AudioLines size={40} />} />
      {canHoverPlay && <audio ref={audioRef} src={shortClip} preload="none" />}
      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Document ──────────────────────────────────────────────────────────

function DocumentThumbnail({
  ext,
  icon,
  poster,
  className,
}: {
  ext: string;
  icon: React.ReactNode;
  poster?: string;
  className?: string;
}) {
  if (poster) {
    return (
      <Wrapper className={className}>
        <RadixAvatar.Root className="w-full h-full">
          <RadixAvatar.Image
            src={poster}
            alt="thumbnail"
            className="w-full h-full object-cover"
          />
          <RadixAvatar.Fallback className="w-full h-full bg-card text-card-foreground flex items-center justify-center">
            {icon}
          </RadixAvatar.Fallback>
        </RadixAvatar.Root>
        <ExtensionBadge ext={ext} />
      </Wrapper>
    );
  }

  return (
    <Wrapper className={className}>
      <IconThumbnail icon={icon} />
      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Archive ───────────────────────────────────────────────────────────

function ArchiveThumbnail({ ext, className }: { ext: string; className?: string }) {
  return (
    <Wrapper className={className}>
      <IconThumbnail icon={<Archive size={40} />} />
      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Unknown ───────────────────────────────────────────────────────────

function UnknownThumbnail({ ext, className }: { ext: string; className?: string }) {
  return (
    <Wrapper className={className}>
      <div className="w-full h-full bg-card text-card-foreground flex justify-center items-center">
        <div className="text-center">
          <File size={40} />
          <div className="h-2" />
          <p className="text-xs text-muted-foreground">Unsupported file</p>
        </div>
      </div>
      <ExtensionBadge ext={ext} />
    </Wrapper>
  );
}

// ─── Shared primitives ─────────────────────────────────────────────────

function Wrapper({
  children,
  onMouseEnter,
  onMouseLeave,
  className,
}: {
  children: React.ReactNode;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  className?: string;
}) {
  return (
    <div
      className={twMerge("relative w-full h-full overflow-hidden", className)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}

function IconThumbnail({ icon }: { icon: React.ReactNode }) {
  return (
    <div className="w-full h-full bg-card text-card-foreground flex justify-center items-center">
      {icon}
    </div>
  );
}

function ExtensionBadge({ ext }: { ext: string }) {
  const label = ext.slice(0, 5).toUpperCase();
  return (
    <span className="absolute bottom-1 right-1 bg-black/60 text-white font-mono text-[10px] font-bold leading-none px-1.5 py-0.5 rounded shadow-xs">
      {label}
    </span>
  );
}

// ─── Utils ─────────────────────────────────────────────────────────────

function normalizeExt(raw: string): string {
  return (raw || "").trim().replace(/^\./, "").toLowerCase();
}

export default MediaThumbnail;
