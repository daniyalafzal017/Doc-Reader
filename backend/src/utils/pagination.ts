import type { PaginatedResponse, PaginationParams } from '../shared/types/common.types.js'

/**
 * Parse page, limit, offset, and optional search query parameters safely.
 */
export function parsePagination(
  query: Record<string, unknown> | undefined,
  defaultLimit = 20,
  maxLimit = 100
): PaginationParams {
  const rawPage = Number(query?.page)
  const rawLimit = Number(query?.limit)

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit
  const offset = (page - 1) * limit

  const rawSearch =
    typeof query?.search === 'string'
      ? query.search.trim()
      : typeof query?.q === 'string'
        ? query.q.trim()
        : ''

  return {
    page,
    limit,
    offset,
    ...(rawSearch ? { search: rawSearch } : {}),
  }
}

/**
 * Build a standardized paginated response envelope.
 */
export function buildPaginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> {
  const safeTotal = Math.max(0, Number(total) || 0)
  const totalPages = safeTotal === 0 ? 1 : Math.ceil(safeTotal / limit)

  return {
    data,
    pagination: {
      page,
      limit,
      total: safeTotal,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  }
}
