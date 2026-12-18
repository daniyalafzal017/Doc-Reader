import { pool } from '../../config/database.js'

async function seedDatabase() {
  console.log('[Seed] Seeding Intelli Docs users, multiple workspaces, folders & folder roles...')

  const users = [
    {
      id: 'usr-1',
      name: 'Alex River',
      email: 'alex@company.com',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      designation: 'Principal Systems Architect',
      department: 'Cloud Infrastructure & AI Platform',
    },
    {
      id: 'usr-2',
      name: 'Sarah Chen',
      email: 'sarah.chen@company.com',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      designation: 'VP of Engineering',
      department: 'Engineering Leadership',
    },
    {
      id: 'usr-3',
      name: 'Elena Rostova',
      email: 'elena.r@company.com',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      designation: 'Lead Information Security Officer',
      department: 'Cybersecurity & Compliance',
    },
    {
      id: 'usr-4',
      name: 'Marcus Vance',
      email: 'marcus.v@company.com',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      designation: 'Staff Distributed Systems Engineer',
      department: 'Core Platform & Storage Engine',
    },
    {
      id: 'usr-5',
      name: 'Devon Miles',
      email: 'devon.m@company.com',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      designation: 'Senior Machine Learning Scientist',
      department: 'AI & Research Platform',
    },
    {
      id: 'adm_01',
      name: 'Chief Admin Operator',
      email: 'admin@intellidocs.local',
      role: 'admin',
      avatar: '',
      designation: 'Platform Administrator',
      department: 'Cloud & LLM Operations',
    },
  ]

  for (const u of users) {
    await pool.query(
      `INSERT INTO user_profiles (id, name, email, role, avatar, designation, department)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING`,
      [u.id, u.name, u.email, u.role, u.avatar, u.designation, u.department]
    )
  }

  const workspaces = [
    {
      id: 'ws-1',
      ownerId: 'usr-1',
      name: 'Acme Core Workspace',
      slug: 'acme-core',
      description: 'Primary corporate engineering space housing system RFCs, microservice contracts, and database architectures.',
      plan: 'Enterprise Tenant',
      iconName: 'Layers',
      colorIndex: 0,
    },
    {
      id: 'ws-2',
      ownerId: 'usr-1',
      name: 'AI Research & Knowledge Lab',
      slug: 'ai-research-lab',
      description: 'Collaborative workspace for multimodal datasets, RAG evaluations, and research media.',
      plan: 'Pro Tenant',
      iconName: 'Sparkles',
      colorIndex: 1,
    },
  ]

  for (const ws of workspaces) {
    await pool.query(
      `INSERT INTO workspaces (id, owner_id, name, slug, description, plan, icon_name, color_index, storage_quota_bytes, storage_used_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)
       ON CONFLICT (id) DO NOTHING`,
      [
        ws.id,
        ws.ownerId,
        ws.name,
        ws.slug,
        ws.description,
        ws.plan,
        ws.iconName,
        ws.colorIndex,
        50 * 1024 * 1024 * 1024,
      ]
    )
  }

  const workspaceMembers = [
    ['ws-1', 'usr-1', 'creator'],
    ['ws-1', 'usr-2', 'admin'],
    ['ws-1', 'usr-3', 'member'],
    ['ws-1', 'usr-4', 'member'],
    ['ws-2', 'usr-1', 'creator'],
    ['ws-2', 'usr-5', 'admin'],
    ['ws-2', 'usr-2', 'member'],
  ]

  for (const [wsId, userId, role] of workspaceMembers) {
    await pool.query(
      `INSERT INTO workspace_members (workspace_id, user_id, workspace_role)
       VALUES ($1, $2, $3)
       ON CONFLICT (workspace_id, user_id) DO NOTHING`,
      [wsId, userId, role]
    )
  }

  const folders = [
    {
      id: 'f-only-me',
      workspaceId: 'ws-1',
      name: 'Only Me',
      description: 'Personal private folder for drafts, scratchpads, and confidential analyses.',
      isPrivate: true,
      creatorId: 'usr-1',
    },
    {
      id: 'f-arch-rfcs',
      workspaceId: 'ws-1',
      name: 'Architecture RFCs',
      description: 'Technical design documents, Lakebase Postgres schemas, media diagrams, and exports.',
      isPrivate: false,
      creatorId: 'usr-1',
    },
    {
      id: 'f-ws2-only-me',
      workspaceId: 'ws-2',
      name: 'Only Me',
      description: 'Private research notes and early experiments.',
      isPrivate: true,
      creatorId: 'usr-1',
    },
    {
      id: 'f-ws2-datasets',
      workspaceId: 'ws-2',
      name: 'Multimodal Datasets',
      description: 'PDFs, audio/video assets, spreadsheets, and archives for RAG pipelines.',
      isPrivate: false,
      creatorId: 'usr-1',
    },
  ]

  for (const f of folders) {
    await pool.query(
      `INSERT INTO folders (id, workspace_id, name, description, is_private, creator_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [f.id, f.workspaceId, f.name, f.description, f.isPrivate, f.creatorId]
    )
  }

  const folderMembers = [
    ['f-only-me', 'usr-1', 'creator'],
    ['f-arch-rfcs', 'usr-1', 'creator'],
    ['f-arch-rfcs', 'usr-2', 'contributor'],
    ['f-arch-rfcs', 'usr-3', 'editor'],
    ['f-arch-rfcs', 'usr-4', 'viewer'],
    ['f-ws2-only-me', 'usr-1', 'creator'],
    ['f-ws2-datasets', 'usr-1', 'creator'],
    ['f-ws2-datasets', 'usr-5', 'contributor'],
    ['f-ws2-datasets', 'usr-2', 'viewer'],
  ]

  for (const [folderId, userId, role] of folderMembers) {
    await pool.query(
      `INSERT INTO folder_members (folder_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (folder_id, user_id) DO NOTHING`,
      [folderId, userId, role]
    )
  }

  console.log('[Seed] Seed completed successfully.')
  await pool.end()
}

seedDatabase().catch((err) => {
  console.error('[Seed] Seed failed:', err)
  process.exit(1)
})
