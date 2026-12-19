export type RefLike =
  | string
  | {
      id?: string | null
      ref?: string | null
      userId?: string | null
      userRef?: string | null
      workspaceId?: string | null
      workspaceRef?: string | null
      folderId?: string | null
      folderRef?: string | null
      documentId?: string | null
      documentRef?: string | null
    }

function pickRef(value: RefLike | null | undefined): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  return (
    value.ref ||
    value.userRef ||
    value.documentRef ||
    value.folderRef ||
    value.workspaceRef ||
    value.id ||
    value.userId ||
    value.documentId ||
    value.folderId ||
    value.workspaceId ||
    ''
  )
}

export function matchesRef(
  target: { id?: string | null; ref?: string | null; userId?: string | null; userRef?: string | null } | null | undefined,
  param: string | null | undefined
): boolean {
  if (!target || !param) return false
  return (
    target.id === param ||
    target.ref === param ||
    target.userId === param ||
    target.userRef === param
  )
}

export const appRoutes = {
  workspace(ws: RefLike): string {
    return `/s/${encodeURIComponent(pickRef(ws))}`
  },
  workspaceOverview(ws: RefLike): string {
    return `/s/${encodeURIComponent(pickRef(ws))}/overview`
  },
  folder(ws: RefLike, fld: RefLike): string {
    return `/s/${encodeURIComponent(pickRef(ws))}/f/${encodeURIComponent(pickRef(fld))}`
  },
  content(ws: RefLike, fld: RefLike, doc: RefLike): string {
    return `/s/${encodeURIComponent(pickRef(ws))}/f/${encodeURIComponent(pickRef(fld))}/c/${encodeURIComponent(pickRef(doc))}`
  },
  manageWorkspace(ws: RefLike): string {
    return `/manage-workspaces/${encodeURIComponent(pickRef(ws))}`
  },
  user(u: RefLike): string {
    return `/users/${encodeURIComponent(pickRef(u))}`
  },
  meeting(m: RefLike): string {
    return `/meetings/${encodeURIComponent(pickRef(m))}`
  },
}
