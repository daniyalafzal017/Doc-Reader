import { useEffect, useRef, useState, type FC, type UIEvent } from 'react'
import { Check, ChevronDown, Search, Users, X } from 'lucide-react'
import { Spinner, ThemeAvatar, ThemeButton } from '@packages/library'
import type { UserAccount } from '../../../types/models'
import { useInfiniteUsersDirectory } from '../hooks/useUsersFeature'

interface PaginatedUserSelectProps {
  label?: string
  placeholder?: string
  value: string
  onChange: (userId: string, selectedUser?: UserAccount) => void
  excludeUserIds?: string[]
  pageSize?: number
}

export const PaginatedUserSelect: FC<PaginatedUserSelectProps> = ({
  label = 'Select User',
  placeholder = 'Choose user...',
  value,
  onChange,
  excludeUserIds = [],
  pageSize = 10,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedUserMeta, setSelectedUserMeta] = useState<UserAccount | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Clear cached meta if parent resets value
  useEffect(() => {
    if (!value) {
      setSelectedUserMeta(null)
    }
  }, [value])

  // API hits GET /api/users paginated ONLY when dropdown is open (enabled: isOpen)
  const {
    users,
    totalCount,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteUsersDirectory({
    limit: pageSize,
    search: debouncedSearch || undefined,
    enabled: isOpen,
  })

  useEffect(() => {
    if (!isOpen) return
    requestAnimationFrame(() => searchInputRef.current?.focus())

    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [isOpen])

  const activeSelected =
    selectedUserMeta?.id === value
      ? selectedUserMeta
      : users.find((u) => u.id === value) || null

  const handleListScroll = (e: UIEvent<HTMLDivElement>) => {
    if (!hasNextPage || isFetchingNextPage) return
    const el = e.currentTarget
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 36) {
      void fetchNextPage()
    }
  }

  return (
    <div ref={containerRef} className="relative space-y-1">
      {label && (
        <label className="text-xs font-semibold text-foreground block">
          {label}
        </label>
      )}

      {/* Dropdown Trigger */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setIsOpen((prev) => !prev)
          }
        }}
        className="w-full h-9 px-2.5 text-xs rounded-lg border border-border bg-background text-foreground flex items-center justify-between gap-2 cursor-pointer hover:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary"
      >
        {activeSelected ? (
          <div className="flex items-center gap-2 min-w-0">
            <ThemeAvatar
              src={activeSelected.avatar}
              name={activeSelected.name}
              size="xs"
            />
            <span className="truncate font-medium">
              {activeSelected.name} ({activeSelected.email})
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground truncate">{placeholder}</span>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {value && (
            <button
              type="button"
              aria-label="Clear selected user"
              onClick={(e) => {
                e.stopPropagation()
                setSelectedUserMeta(null)
                onChange('', undefined)
              }}
              className="p-0.5 rounded text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>

      {/* On-Open Paginated Users Dropdown Panel */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden">
          {/* Search Bar */}
          <div className="p-2 border-b border-border/60 bg-muted/30">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search system users..."
                className="w-full h-8 pl-8 pr-2.5 text-xs rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Paginated Users List */}
          <div
            onScroll={handleListScroll}
            className="max-h-56 overflow-y-auto custom-scrollbar divide-y divide-border/40"
          >
            {isLoading && users.length === 0 ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Spinner size="sm" />
                <span>Loading users...</span>
              </div>
            ) : users.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-muted-foreground space-y-1">
                <Users className="h-5 w-5 mx-auto opacity-50" />
                <p>No matching users found.</p>
              </div>
            ) : (
              users.map((u) => {
                const isAlreadyMember = excludeUserIds.includes(u.id)
                const isSelected = u.id === value
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={isAlreadyMember}
                    onClick={() => {
                      if (isAlreadyMember) return
                      setSelectedUserMeta(u)
                      onChange(u.id, u)
                      setIsOpen(false)
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                      isAlreadyMember
                        ? 'opacity-50 cursor-not-allowed bg-muted/20'
                        : isSelected
                          ? 'bg-primary/10 text-foreground'
                          : 'hover:bg-muted/60 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ThemeAvatar src={u.avatar} name={u.name} size="xs" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{u.name}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {u.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAlreadyMember ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">
                          Added
                        </span>
                      ) : isSelected ? (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <span className="text-[10px] text-muted-foreground capitalize">
                          {u.role}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Pagination Footer */}
          <div className="px-3 py-2 border-t border-border/60 bg-muted/20 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              {users.length} of {totalCount} user{totalCount === 1 ? '' : 's'}
              {isFetching && !isLoading ? ' • syncing' : ''}
            </span>
            {hasNextPage && (
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                isLoading={isFetchingNextPage}
                loadingText="Loading..."
                onClick={() => void fetchNextPage()}
                className="h-6 px-2 text-[11px]"
              >
                Load more
              </ThemeButton>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
