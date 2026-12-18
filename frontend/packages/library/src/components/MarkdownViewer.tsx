import * as React from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy } from 'lucide-react'
import {
  CitationHoverPopover,
  type MarkdownCitation,
} from './CitationHoverPopover'
import { cn } from '../utils/cn'

export interface MarkdownViewerProps {
  /** Markdown source string to render */
  content: string
  /** Tighter vertical spacing for chat message bubbles */
  compact?: boolean
  /** Optional RAG citations to resolve inline tokens like 【4†L1-L9】 or [1] */
  citations?: MarkdownCitation[]
  /** Callback when a citation pill or popover "Open" CTA is clicked */
  onOpenCitation?: (citation: MarkdownCitation) => void
  className?: string
}

interface MarkdownCodeBlockProps {
  language?: string
  code: string
}

const MarkdownCodeBlock: React.FC<MarkdownCodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors in restricted environments
    }
  }

  return (
    <div className="my-2.5 rounded-xl border border-border bg-muted/45 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/70 bg-muted/60 text-[11px] text-muted-foreground">
        <span className="font-mono uppercase tracking-wide">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-primary" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function resolveCitationIndex(
  rawNum: number,
  citations: MarkdownCitation[]
): number {
  if (rawNum >= 1 && rawNum <= citations.length) return rawNum - 1
  const byChunk = citations.findIndex((c) => c.chunkIndex === rawNum)
  if (byChunk >= 0) return byChunk
  return 0
}

function preprocessCitationTokens(
  content: string,
  citations?: MarkdownCitation[]
): string {
  if (!content) return ''
  const segments = content.split(/(```[\s\S]*?```)/g)

  return segments
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment

      let next = segment.replace(
        /【(\d+)(?:†([^】]*))?】/g,
        (_full, rawIndex: string, rawMeta?: string) => {
          if (!citations || citations.length === 0) return ''
          const resolvedIdx = resolveCitationIndex(Number(rawIndex), citations)
          const meta = (rawMeta || '').trim()
          return `[__cite__](#__cite__${resolvedIdx}__${encodeURIComponent(meta)})`
        }
      )

      if (citations && citations.length > 0) {
        next = next.replace(/\[(\d+)\](?!\()/g, (_full, rawIndex: string) => {
          const resolvedIdx = resolveCitationIndex(Number(rawIndex), citations)
          return `[__cite__](#__cite__${resolvedIdx}__)`
        })
      }

      return next
    })
    .join('')
}

function createMarkdownComponents(
  compact: boolean,
  citations?: MarkdownCitation[],
  onOpenCitation?: (citation: MarkdownCitation) => void
): Components {
  return {
    h1: ({ children }) => (
      <h1
        className={cn(
          'font-bold tracking-tight text-foreground border-b border-border/60 pb-1.5',
          compact ? 'text-base sm:text-lg mt-3 mb-1.5' : 'text-xl sm:text-2xl mt-5 mb-3'
        )}
      >
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2
        className={cn(
          'font-bold tracking-tight text-foreground',
          compact ? 'text-sm sm:text-base mt-2.5 mb-1' : 'text-lg sm:text-xl mt-4 mb-2'
        )}
      >
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3
        className={cn(
          'font-semibold text-foreground',
          compact ? 'text-xs sm:text-sm mt-2 mb-1' : 'text-base sm:text-lg mt-3 mb-1.5'
        )}
      >
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="text-xs sm:text-sm font-semibold text-foreground mt-2 mb-1">
        {children}
      </h4>
    ),
    p: ({ children }) => (
      <p
        className={cn(
          'leading-relaxed text-foreground/95 last:mb-0',
          compact ? 'text-xs sm:text-sm mb-2' : 'text-sm mb-3'
        )}
      >
        {children}
      </p>
    ),
    ul: ({ children }) => (
      <ul
        className={cn(
          'list-disc pl-5 space-y-1 text-foreground/95',
          compact ? 'text-xs sm:text-sm mb-2' : 'text-sm mb-3'
        )}
      >
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol
        className={cn(
          'list-decimal pl-5 space-y-1 text-foreground/95',
          compact ? 'text-xs sm:text-sm mb-2' : 'text-sm mb-3'
        )}
      >
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    blockquote: ({ children }) => (
      <blockquote className="my-2.5 border-l-2 border-primary/60 bg-muted/35 pl-3.5 pr-2 py-1.5 rounded-r-lg text-xs sm:text-sm text-muted-foreground italic">
        {children}
      </blockquote>
    ),
    hr: () => <hr className="my-3 border-border/70" />,
    a: ({ href, children }) => {
      if (href && href.startsWith('#__cite__')) {
        const rest = href.slice('#__cite__'.length)
        const sepIdx = rest.indexOf('__')
        const idxStr = sepIdx >= 0 ? rest.slice(0, sepIdx) : rest
        const rawMeta = sepIdx >= 0 ? rest.slice(sepIdx + 2) : ''
        const citeIndex = Number(idxStr)
        const citation =
          citations && !Number.isNaN(citeIndex) ? citations[citeIndex] : undefined
        if (citation) {
          let lineRef = ''
          try {
            lineRef = rawMeta ? decodeURIComponent(rawMeta) : ''
          } catch {
            lineRef = rawMeta
          }
          return (
            <CitationHoverPopover
              citation={citation}
              lineRef={lineRef || undefined}
              onOpen={onOpenCitation}
            />
          )
        }
        return null
      }

      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-medium underline underline-offset-2 hover:opacity-80 break-words"
        >
          {children}
        </a>
      )
    },
    strong: ({ children }) => (
      <strong className="font-semibold text-foreground">{children}</strong>
    ),
    em: ({ children }) => <em className="italic text-foreground/90">{children}</em>,
    table: ({ children }) => (
      <div className="my-2.5 overflow-x-auto rounded-xl border border-border bg-card/70">
        <table className="w-full border-collapse text-left text-xs">{children}</table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-muted/55 border-b border-border">{children}</thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-border/50">{children}</tbody>
    ),
    tr: ({ children }) => (
      <tr className="hover:bg-muted/25 transition-colors">{children}</tr>
    ),
    th: ({ children }) => (
      <th className="px-3 py-2 font-semibold text-foreground whitespace-nowrap">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-3 py-2 text-muted-foreground align-top">{children}</td>
    ),
    pre: ({ children }) => <>{children}</>,
    code: ({ className, children, ...props }) => {
      const match = /language-([a-zA-Z0-9_-]+)/.exec(className || '')
      const rawText = String(children ?? '').replace(/\n$/, '')
      const isBlock = Boolean(match) || rawText.includes('\n')

      if (isBlock) {
        return <MarkdownCodeBlock language={match?.[1]} code={rawText} />
      }

      return (
        <code
          {...props}
          className="px-1.5 py-0.5 rounded-md bg-muted text-foreground font-mono text-[0.85em] border border-border/50"
        >
          {children}
        </code>
      )
    },
    img: ({ src, alt }) => (
      <img
        src={src}
        alt={alt || ''}
        loading="lazy"
        className="max-w-full rounded-xl border border-border my-2"
      />
    ),
  }
}

/**
 * Reusable GitHub-Flavored Markdown viewer styled with Intelli Docs theme tokens.
 */
export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  content,
  compact = false,
  citations,
  onOpenCitation,
  className,
}) => {
  const components = React.useMemo(
    () => createMarkdownComponents(compact, citations, onOpenCitation),
    [compact, citations, onOpenCitation]
  )

  const processedContent = React.useMemo(
    () => preprocessCitationTokens(content || '', citations),
    [content, citations]
  )

  return (
    <div
      className={cn(
        'min-w-0 break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {processedContent}
      </ReactMarkdown>
    </div>
  )
}

export default MarkdownViewer
