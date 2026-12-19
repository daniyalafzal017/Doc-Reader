import * as React from 'react'
import { cn } from '../utils/cn'
import { Table } from './ui/Table'
import { Checkbox } from './primitives/Checkbox'
import { Inbox } from 'lucide-react'

export interface TableColumn<T> {
  /** Unique key for the column */
  id?: string
  /** Column header title or custom renderer */
  header: React.ReactNode | ((info: { column: TableColumn<T> }) => React.ReactNode)
  /** Key of data item to automatically access */
  accessorKey?: keyof T
  /** Custom cell renderer */
  cell?: (item: T, index: number) => React.ReactNode
  /** Cell class names */
  className?: string
  /** Header th class names */
  headerClassName?: string
  /** Column alignment */
  align?: 'left' | 'center' | 'right'
  /** Explicit column width (e.g. '120px', '25%') */
  width?: string
}

export interface DataTableProps<T> {
  /** Array of column configurations */
  columns: TableColumn<T>[]
  /** Data array to render */
  data: T[]
  /** Unique row key getter */
  keyExtractor?: (item: T, index: number) => string | number
  /** Callback on row click */
  onRowClick?: (item: T, index: number) => void
  /** Loading state indicator */
  isLoading?: boolean
  /** Loading text or skeleton count */
  loadingRowsCount?: number
  /** Custom empty state node */
  emptyState?: React.ReactNode
  /** Default empty state title/message */
  emptyTitle?: string
  emptyMessage?: string
  /** Root container className */
  className?: string
  /** Table body element className */
  tableClassName?: string
  /** Header row className */
  headerRowClassName?: string
  /** Row className or getter */
  rowClassName?: string | ((item: T, index: number) => string)
  /** Enable row hover effect (defaults to true) */
  hoverable?: boolean
  /** Alternating striped row backgrounds */
  striped?: boolean
  /** Compact table padding */
  compact?: boolean
  /** Selected row ids for highlighting */
  selectedRowIds?: (string | number)[]
  /** Enable row selection checkboxes */
  selectable?: boolean
  /** Callback when a single row checkbox toggles */
  onToggleRow?: (rowKey: string | number, checked: boolean) => void
  /** Callback when the header Select All checkbox toggles */
  onToggleAll?: (checked: boolean) => void
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  isLoading = false,
  loadingRowsCount = 4,
  emptyState,
  emptyTitle = 'No data found',
  emptyMessage = 'There are no items to display in this table.',
  className,
  tableClassName,
  headerRowClassName,
  rowClassName,
  hoverable = true,
  striped = false,
  compact = false,
  selectedRowIds = [],
  selectable = false,
  onToggleRow,
  onToggleAll,
}: DataTableProps<T>) {
  const getRowKey = (item: T, index: number): string | number => {
    if (keyExtractor) return keyExtractor(item, index)
    if (item.id !== undefined) return item.id
    if (item.key !== undefined) return item.key
    return index
  }

  const paddingClass = compact ? 'px-3 py-2' : 'px-4 py-3.5'
  const allVisibleSelected =
    selectable &&
    data.length > 0 &&
    data.every((item, idx) => selectedRowIds.includes(getRowKey(item, idx)))
  const totalCols = columns.length + (selectable ? 1 : 0)

  return (
    <Table.Root className={className}>
      {/* Table Header */}
      <Table.Header className={headerRowClassName}>
        <Table.Row>
          {selectable && (
            <Table.HeaderCell width="44px" align="center" className={cn(paddingClass, 'pr-2')}>
              <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={allVisibleSelected}
                  disabled={data.length === 0 || isLoading}
                  onCheckedChange={(checked) => onToggleAll?.(checked === true)}
                  aria-label="Select all rows"
                />
              </div>
            </Table.HeaderCell>
          )}
          {columns.map((col, idx) => {
            const headerContent =
              typeof col.header === 'function' ? col.header({ column: col }) : col.header

            return (
              <Table.HeaderCell
                key={col.id || String(col.accessorKey) || idx}
                align={col.align}
                width={col.width}
                className={cn(paddingClass, col.headerClassName)}
              >
                {headerContent}
              </Table.HeaderCell>
            )
          })}
        </Table.Row>
      </Table.Header>

      {/* Table Body */}
      <Table.Body className={tableClassName}>
        {isLoading ? (
          // Loading Skeleton Rows
          Array.from({ length: loadingRowsCount }).map((_, rIdx) => (
            <Table.Row key={`skeleton-${rIdx}`} className="animate-pulse">
              {selectable && (
                <Table.Cell width="44px" align="center" className={cn(paddingClass, 'pr-2')}>
                  <div className="h-4 w-4 rounded bg-muted/60 mx-auto" />
                </Table.Cell>
              )}
              {columns.map((col, cIdx) => (
                <Table.Cell
                  key={`cell-${rIdx}-${cIdx}`}
                  align={col.align}
                  width={col.width}
                  className={cn(paddingClass, col.className)}
                >
                  <div className="h-4 rounded bg-muted/60 w-3/4" />
                </Table.Cell>
              ))}
            </Table.Row>
          ))
        ) : data.length === 0 ? (
          // Empty State Row
          <Table.Row>
            <td colSpan={totalCols} className="p-10 text-center">
              {emptyState || (
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="h-10 w-10 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <h4 className="text-sm font-semibold text-foreground">{emptyTitle}</h4>
                  <p className="text-xs text-muted-foreground max-w-sm">{emptyMessage}</p>
                </div>
              )}
            </td>
          </Table.Row>
        ) : (
          // Data Rows
          data.map((item, rowIndex) => {
            const rowKey = getRowKey(item, rowIndex)
            const isSelected = selectedRowIds.includes(rowKey)
            const customRowClass =
              typeof rowClassName === 'function' ? rowClassName(item, rowIndex) : rowClassName

            return (
              <Table.Row
                key={rowKey}
                onClick={onRowClick ? () => onRowClick(item, rowIndex) : undefined}
                className={cn(
                  hoverable && 'hover:bg-muted/40',
                  striped && rowIndex % 2 === 1 && 'bg-muted/15',
                  isSelected && 'bg-primary/10 border-l-2 border-primary',
                  customRowClass
                )}
              >
                {selectable && (
                  <Table.Cell
                    width="44px"
                    align="center"
                    className={cn(paddingClass, 'pr-2')}
                  >
                    <div
                      className="flex items-center justify-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) => onToggleRow?.(rowKey, checked === true)}
                        aria-label={`Select row ${String(rowKey)}`}
                      />
                    </div>
                  </Table.Cell>
                )}
                {columns.map((col, colIndex) => {
                  let content: React.ReactNode = null
                  if (col.cell) {
                    content = col.cell(item, rowIndex)
                  } else if (col.accessorKey) {
                    const val = item[col.accessorKey]
                    content = val !== undefined && val !== null ? String(val) : '—'
                  }

                  return (
                    <Table.Cell
                      key={col.id || String(col.accessorKey) || colIndex}
                      align={col.align}
                      width={col.width}
                      className={cn(paddingClass, col.className)}
                    >
                      {content}
                    </Table.Cell>
                  )
                })}
              </Table.Row>
            )
          })
        )}
      </Table.Body>
    </Table.Root>
  )
}

// Aliases for seamless imports
export const ThemeTable = DataTable
export default DataTable
