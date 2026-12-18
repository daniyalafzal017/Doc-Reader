import { useState, type FC } from 'react'
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  FileText,
  Folder,
} from 'lucide-react'
import { ThemeButton, DeleteConfirmationDialog, Spinner } from '@packages/library'
import { useTrash } from '../hooks/useTrash'
import { useWorkspaces } from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'

export const TrashPage: FC = () => {
  const [page, setPage] = useState(1)
  const { workspaces } = useWorkspaces({ page: 1, limit: 10 })
  const activeWorkspace = workspaces[0]
  const { items, pagination, restoreItem, permanentDelete, emptyTrash, isLoading, isFetching } =
    useTrash(activeWorkspace?.id, { page, limit: 15 })

  const [emptyTrashConfirm, setEmptyTrashConfirm] = useState(false)

  const handleEmptyTrashConfirm = async () => {
    await emptyTrash()
    setEmptyTrashConfirm(false)
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive mb-1">
            <Trash2 className="h-3.5 w-3.5" />
            <span>Recycle & Recovery Bin</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Trash
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Deleted files in{' '}
            <span className="text-foreground font-medium">
              {activeWorkspace?.name || 'your workspace'}
            </span>
            . Restore items or purge them permanently from Neon Object Storage.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-2.5">
            <ThemeButton
              variant="destructive"
              size="sm"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => setEmptyTrashConfirm(true)}
            >
              Empty Trash
            </ThemeButton>
          </div>
        )}
      </div>

      {/* Info notice */}
      <div className="p-4 rounded-xl border border-border bg-muted/40 text-xs text-muted-foreground flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-primary" />
        <span>
          Recovered items return to their original folder. Permanent deletion removes both the database record and S3 object.
        </span>
      </div>

      {/* Trash Contents or Empty State */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="md" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-16 text-center">
            <div className="h-14 w-14 rounded-2xl bg-muted/50 text-muted-foreground flex items-center justify-center mx-auto mb-4 border border-border/50">
              <Trash2 className="h-7 w-7 opacity-40" />
            </div>
            <h3 className="text-base font-bold text-foreground">Trash is empty</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Any files you delete will appear here so you can restore or permanently purge them.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/30 text-muted-foreground font-semibold uppercase tracking-wider border-b border-border/40">
                <tr>
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3">Original Location</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Deleted</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 text-foreground">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium flex items-center gap-2.5">
                      {item.type.toLowerCase() === 'folder' ? (
                        <Folder className="h-4 w-4 text-muted-foreground shrink-0" />
                      ) : (
                        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <span className="truncate max-w-xs">{item.name}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground truncate max-w-[200px]">
                      {item.originalLocation}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.size}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(item.deletedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <ThemeButton
                        variant="ghost"
                        size="sm"
                        leftIcon={<RotateCcw className="h-3 w-3" />}
                        onClick={() => void restoreItem(item.id)}
                        className="text-xs text-foreground hover:bg-muted h-7 px-2"
                      >
                        Restore
                      </ThemeButton>
                      <ThemeButton
                        variant="ghost"
                        size="sm"
                        leftIcon={<Trash2 className="h-3 w-3" />}
                        onClick={() => void permanentDelete(item.id)}
                        className="text-xs text-destructive hover:bg-destructive/10 h-7 px-2"
                      >
                        Purge
                      </ThemeButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaginationControls
        pagination={pagination}
        onPageChange={setPage}
        itemLabel="deleted items"
        isFetching={isFetching}
      />

      {/* Empty Trash Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={emptyTrashConfirm}
        onClose={() => setEmptyTrashConfirm(false)}
        onConfirm={() => void handleEmptyTrashConfirm()}
        title="Empty Trash Bin"
        description="Are you sure you want to permanently empty the trash bin? All deleted files will be purged from Neon Object Storage immediately."
        confirmText="Empty All Items"
      />
    </div>
  )
}
