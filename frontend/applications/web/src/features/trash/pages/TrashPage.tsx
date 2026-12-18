import { useState, type FC } from 'react'
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  FileText,
  Folder,
  Search,
  CheckCircle2,
} from 'lucide-react'
import { ThemeButton, DeleteConfirmationDialog } from '@packages/library'
import { useTrash } from '../hooks/useTrash'
import { WORKSPACES } from '../../../data/workspaces'

export const TrashPage: FC = () => {
  const workspace = WORKSPACES[0]
  const { items: queryItems, restoreItem, permanentDelete, emptyTrash, isLoading } = useTrash(workspace.id)

  const [localItems, setLocalItems] = useState<any[] | null>(null)
  const [emptyTrashConfirm, setEmptyTrashConfirm] = useState(false)
  const items = localItems || queryItems

  const handleEmptyTrashConfirm = async () => {
    await emptyTrash()
    setLocalItems([])
    setEmptyTrashConfirm(false)
  }

  const handleRestore = async (id: string) => {
    await restoreItem(id)
    setLocalItems(items.filter((i) => i.id !== id))
  }

  const handleDelete = async (id: string) => {
    await permanentDelete(id)
    setLocalItems(items.filter((i) => i.id !== id))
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
            Deleted files and folders in <span className="text-foreground font-medium">{workspace.name}</span>. Items are permanently deleted after 30 days.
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
      <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 text-xs text-amber-500 flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          Recovered items will return to their original folder. Files deleted permanently cannot be restored from vectors.
        </span>
      </div>

      {/* Trash Contents or Empty State */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {items.length === 0 ? (
          <div className="p-16 text-center">
            <div className="h-14 w-14 rounded-2xl bg-muted/50 text-muted-foreground flex items-center justify-center mx-auto mb-4 border border-border/50">
              <Trash2 className="h-7 w-7 opacity-40" />
            </div>
            <h3 className="text-base font-bold text-foreground">Trash is empty</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Any documents or folders you delete will appear here for 30 days before being permanently purged.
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
                      {item.type === 'folder' ? (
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
                    <td className="px-4 py-3 text-muted-foreground">{item.deletedAt}</td>
                    <td className="px-4 py-3 text-right">
                      <ThemeButton
                        variant="ghost"
                        size="sm"
                        leftIcon={<RotateCcw className="h-3 w-3" />}
                        onClick={() => handleRestore(item.id)}
                        className="text-xs text-foreground hover:bg-muted h-7 px-2"
                      >
                        Restore
                      </ThemeButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Empty Trash Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={emptyTrashConfirm}
        onClose={() => setEmptyTrashConfirm(false)}
        onConfirm={handleEmptyTrashConfirm}
        title="Empty Trash Bin"
        description="Are you sure you want to permanently empty the trash bin? All deleted files and folders will be purged immediately and cannot be recovered."
        confirmText="Empty All Items"
      />
    </div>
  )
}
