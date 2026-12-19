import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  Mail,
  MapPin,
  Search,
  Users,
} from 'lucide-react'
import {
  LoadMorePagination,
  RoleBadge,
  Spinner,
  ThemeAvatar,
} from '@packages/library'
import { useInfiniteUsersDirectory } from '../hooks/useUsersFeature'
import { appRoutes } from '../../../utils/routes'

export const UsersDirectoryPage: FC = () => {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')

  const {
    users,
    totalCount,
    hasNextPage,
    isLoading,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteUsersDirectory({
    limit: 12,
    search: searchQuery.trim() || undefined,
  })

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Users className="h-3.5 w-3.5" />
            <span>Collaborator Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            People
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse workspace members and inspect any user's profile, stats, and shared spaces.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, email, or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {isLoading && users.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : users.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-2">
          <Users className="h-10 w-10 text-muted-foreground mx-auto opacity-30" />
          <h3 className="text-sm font-bold text-foreground">No users found</h3>
          <p className="text-xs text-muted-foreground">
            Try adjusting your search query.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((person) => (
              <div
                key={person.id}
                onClick={() => navigate(appRoutes.user(person.ref || person.id))}
                className="group p-5 rounded-2xl border border-border bg-card hover:border-primary/50 hover:bg-muted/30 transition-all cursor-pointer flex flex-col justify-between space-y-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ThemeAvatar
                        src={person.avatar}
                        name={person.name}
                        size="xl"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {person.name}
                        </h2>
                        <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{person.email}</span>
                        </p>
                      </div>
                    </div>
                    <RoleBadge role={person.role} size="xs" />
                  </div>

                  {(person.designation || person.department || person.location) && (
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {(person.designation || person.department) && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                          <span className="truncate">
                            {[person.designation, person.department]
                              .filter(Boolean)
                              .join(' • ')}
                          </span>
                        </div>
                      )}
                      {person.location && (
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{person.location}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-border/40 flex items-center justify-end text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    View User Detail <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          <LoadMorePagination
            loadedCount={users.length}
            totalCount={totalCount}
            hasNextPage={hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            itemLabel="people"
          />
        </div>
      )}
    </div>
  )
}
