/**
 * Intelli Docs - Global Central Mock Database (mockDb.ts)
 * Comprehensive relational mock data store for users, workspaces, folders,
 * content items, folder members with distinct roles, and query helpers.
 */

// ============================================================================
// TYPES & SCHEMAS
// ============================================================================

export type SystemRole = 'superadmin' | 'admin' | 'user'

export type WorkspaceRole = 'creator' | 'admin' | 'member'
export type WorkspaceMemberRole = WorkspaceRole | 'owner' | 'guest'

/**
 * Roles for folder members as requested:
 * - 'creator': Created the folder and has full management rights
 * - 'contributor': Can upload, modify, and delete documents
 * - 'editor': Can annotate, review, and modify metadata
 * - 'viewer': Read-only access to files and semantic chat
 */
export type FolderMemberRole = 'creator' | 'contributor' | 'editor' | 'viewer'

export interface UserAccount {
  id: string
  name: string
  email: string
  password: string // Plain text password for validation
  avatar: string
  role: SystemRole
  designation: string
  department: string
  phoneNumber?: string
  timezone: string
  status: 'active' | 'away' | 'offline'
  bio?: string
  createdAt: string
  updatedAt: string
  preferences: {
    theme: 'light' | 'dark' | 'system'
    emailNotifications: boolean
    aiAutosuggest: boolean
    soundEffects: boolean
  }
}

export interface DocumentAuthor {
  id: string
  name: string
  email: string
  avatar: string
}

export interface DocumentItem {
  id: string
  folderId: string
  workspaceId: string
  name: string
  extension: 'pdf' | 'docx' | 'md' | 'xlsx' | 'json' | 'txt' | string
  sizeBytes: number
  sizeFormatted: string
  type: string
  status: 'indexed' | 'processing' | 'ready' | 'error'
  vectorChunksCount: number
  summary: string
  tags: string[]
  createdAt: string
  updatedAt: string
  author: DocumentAuthor
  downloadUrl?: string
  contentPreview?: string
}

export interface FolderMember {
  userId: string
  name: string
  email: string
  avatar: string
  role: FolderMemberRole
  addedAt: string
}

export interface WorkspaceFolder {
  id: string
  workspaceId: string
  name: string
  avatar?: string
  iconName?: 'Folder' | 'Lock' | 'Layers' | 'FileCode' | 'Shield' | 'Cpu' | 'Database'
  description: string
  isPrivate: boolean
  createdAt: string
  updatedAt: string
  creator: {
    id: string
    name: string
    email: string
    avatar: string
  }
  members: FolderMember[]
  content: DocumentItem[]
  filesCount: number
}

export interface WorkspaceMember {
  userId: string
  name: string
  email: string
  avatar: string
  workspaceRole: WorkspaceRole
  joinedAt: string
  status: 'active' | 'invited' | 'suspended'
}

export interface WorkspaceColorTheme {
  gradient: string
  bgSoft: string
  text: string
  border: string
  activeGlow: string
}

export interface Workspace {
  id: string
  ownerId: string
  name: string
  slug: string
  description: string
  avatar: string
  iconName: 'Layers' | 'Sparkles' | 'ShieldCheck'
  color: WorkspaceColorTheme
  plan: string
  storageQuotaBytes: number
  storageUsedBytes: number
  createdAt: string
  updatedAt: string
  members: WorkspaceMember[]
  folders: WorkspaceFolder[]
}

export interface UserWithWorkspaces extends UserAccount {
  workspaces: Workspace[]
}

// ============================================================================
// SEED USERS
// ============================================================================

export const MOCK_USERS: UserAccount[] = [
  {
    id: 'usr-1',
    name: 'Alex River',
    email: 'alex@company.com',
    password: 'Password123!',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    role: 'user',
    designation: 'Principal Systems Architect',
    department: 'Cloud Infrastructure & AI Platform',
    phoneNumber: '+1 (555) 234-5678',
    timezone: 'UTC-5 (EST)',
    status: 'active',
    bio: 'Overseeing high-throughput vector ingestion, distributed retrieval engines, and SOC-2 security boundaries.',
    createdAt: '2025-01-15T08:30:00Z',
    updatedAt: '2026-10-24T12:00:00Z',
    preferences: {
      theme: 'dark',
      emailNotifications: true,
      aiAutosuggest: true,
      soundEffects: false,
    },
  },
  {
    id: 'usr-2',
    name: 'Sarah Chen',
    email: 'sarah.chen@company.com',
    password: 'sarah123',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    designation: 'VP of Engineering',
    department: 'Engineering Leadership',
    phoneNumber: '+1 (555) 345-6789',
    timezone: 'UTC-8 (PST)',
    status: 'active',
    bio: 'Directing global product engineering, developer experience, and multi-tenant cloud workspaces.',
    createdAt: '2025-01-10T09:00:00Z',
    updatedAt: '2026-10-20T10:15:00Z',
    preferences: {
      theme: 'system',
      emailNotifications: true,
      aiAutosuggest: true,
      soundEffects: true,
    },
  },
  {
    id: 'usr-3',
    name: 'Elena Rostova',
    email: 'elena.r@company.com',
    password: 'elena123',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    designation: 'Lead Information Security Officer',
    department: 'Cybersecurity & Compliance',
    phoneNumber: '+1 (555) 456-7890',
    timezone: 'UTC+1 (CET)',
    status: 'active',
    bio: 'Auditing cryptographic boundaries, secrets zero-trust policies, and ISO-27001 standard adherence.',
    createdAt: '2025-02-01T11:20:00Z',
    updatedAt: '2026-10-18T16:45:00Z',
    preferences: {
      theme: 'dark',
      emailNotifications: true,
      aiAutosuggest: false,
      soundEffects: false,
    },
  },
  {
    id: 'usr-4',
    name: 'Marcus Vance',
    email: 'marcus.v@company.com',
    password: 'marcus123',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    role: 'user',
    designation: 'Staff Distributed Systems Engineer',
    department: 'Core Platform & Storage Engine',
    phoneNumber: '+1 (555) 567-8901',
    timezone: 'UTC-5 (EST)',
    status: 'away',
    bio: 'Designing LSM-tree vector indices, Raft consensus nodes, and asynchronous object store pipelines.',
    createdAt: '2025-02-15T14:10:00Z',
    updatedAt: '2026-10-23T18:00:00Z',
    preferences: {
      theme: 'dark',
      emailNotifications: false,
      aiAutosuggest: true,
      soundEffects: false,
    },
  },
  {
    id: 'usr-5',
    name: 'Devon Miles',
    email: 'devon.m@company.com',
    password: 'devon123',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    role: 'user',
    designation: 'Senior Machine Learning Scientist',
    department: 'AI & Research Platform',
    phoneNumber: '+1 (555) 678-9012',
    timezone: 'UTC-8 (PST)',
    status: 'active',
    bio: 'Focusing on contextual reranking, cross-encoder relevance, and fine-tuning lightweight reasoning models.',
    createdAt: '2025-03-01T10:00:00Z',
    updatedAt: '2026-10-22T09:30:00Z',
    preferences: {
      theme: 'light',
      emailNotifications: true,
      aiAutosuggest: true,
      soundEffects: true,
    },
  },
]

// ============================================================================
// WORKSPACES WITH FOLDERS, ROLES, AND CONTENT
// ============================================================================

export const MOCK_WORKSPACES: Workspace[] = [
  {
    id: 'ws-1',
    ownerId: 'usr-1',
    name: 'Acme Core Workspace',
    slug: 'acme-core',
    description: 'Primary corporate engineering space housing system RFCs, microservice contracts, and database architectures.',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80',
    iconName: 'Layers',
    color: {
      gradient: 'bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600',
      bgSoft: 'bg-blue-500/15',
      text: 'text-blue-500 dark:text-blue-400',
      border: 'border-blue-500/30',
      activeGlow: 'ring-2 ring-indigo-500/60 shadow-md shadow-indigo-500/25',
    },
    plan: 'Enterprise Tenant',
    storageQuotaBytes: 50 * 1024 * 1024 * 1024, // 50 GB
    storageUsedBytes: 12.4 * 1024 * 1024 * 1024, // 12.4 GB
    createdAt: '2025-01-15T09:00:00Z',
    updatedAt: '2026-10-24T12:00:00Z',
    members: [
      {
        userId: 'usr-1',
        name: 'Alex River',
        email: 'alex@company.com',
        avatar: MOCK_USERS[0].avatar,
        workspaceRole: 'creator',
        joinedAt: '2025-01-15T09:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-2',
        name: 'Sarah Chen',
        email: 'sarah.chen@company.com',
        avatar: MOCK_USERS[1].avatar,
        workspaceRole: 'admin',
        joinedAt: '2025-01-16T10:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-3',
        name: 'Elena Rostova',
        email: 'elena.r@company.com',
        avatar: MOCK_USERS[2].avatar,
        workspaceRole: 'member',
        joinedAt: '2025-02-02T14:30:00Z',
        status: 'active',
      },
      {
        userId: 'usr-4',
        name: 'Marcus Vance',
        email: 'marcus.v@company.com',
        avatar: MOCK_USERS[3].avatar,
        workspaceRole: 'member',
        joinedAt: '2025-02-16T11:00:00Z',
        status: 'active',
      },
    ],
    folders: [
      {
        id: 'f-only-me-1',
        workspaceId: 'ws-1',
        name: 'Only me',
        avatar: 'lock-avatar',
        iconName: 'Lock',
        description: 'Personal confidential notes, encrypted research drafts, and private documents only accessible to you.',
        isPrivate: true,
        createdAt: '2025-01-15T09:05:00Z',
        updatedAt: '2026-10-24T08:15:00Z',
        creator: {
          id: 'usr-1',
          name: 'Alex River',
          email: 'alex@company.com',
          avatar: MOCK_USERS[0].avatar,
        },
        members: [
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'creator',
            addedAt: '2025-01-15T09:05:00Z',
          },
        ],
        filesCount: 6,
        content: [
          {
            id: 'doc-om-1',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'Personal Vault Master Cryptographic Keys.md',
            extension: 'md',
            sizeBytes: 14 * 1024,
            sizeFormatted: '14.2 KB',
            type: 'Markdown Security Note',
            status: 'ready',
            vectorChunksCount: 6,
            summary: 'GPG signing keys, passphrases, and offline hardware security token backup codes.',
            tags: ['Private', 'Keys', 'GPG'],
            createdAt: '2026-09-12T14:22:00Z',
            updatedAt: '2026-10-24T08:10:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-2',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'Executive Compensation & Stock Option Strategy.docx',
            extension: 'docx',
            sizeBytes: 84 * 1024,
            sizeFormatted: '84.0 KB',
            type: 'Confidential Strategy',
            status: 'ready',
            vectorChunksCount: 18,
            summary: 'Board compensation review, equity milestone projections, and tax advisory roadmap.',
            tags: ['Executive', 'Confidential', 'HR'],
            createdAt: '2026-10-02T11:00:00Z',
            updatedAt: '2026-10-20T16:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-3',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'Stealth Architecture Q4 Whitepaper Draft.pdf',
            extension: 'pdf',
            sizeBytes: 2.1 * 1024 * 1024,
            sizeFormatted: '2.1 MB',
            type: 'Research Draft',
            status: 'ready',
            vectorChunksCount: 94,
            summary: 'Unpublished confidential draft on sub-millisecond edge vector embeddings.',
            tags: ['Draft', 'R&D', 'Unpublished'],
            createdAt: '2026-10-15T09:30:00Z',
            updatedAt: '2026-10-22T19:40:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-4',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'Personal Development & 360 Feedback Notes.md',
            extension: 'md',
            sizeBytes: 28 * 1024,
            sizeFormatted: '28.5 KB',
            type: 'Markdown Note',
            status: 'ready',
            vectorChunksCount: 12,
            summary: 'Reflective leadership notes, mentorship feedback, and quarterly OKR milestones.',
            tags: ['Notes', 'Personal', 'OKRs'],
            createdAt: '2026-08-01T10:00:00Z',
            updatedAt: '2026-10-18T14:15:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-img-1',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'System-Cluster-Security-Topology.png',
            extension: 'png',
            sizeBytes: 1.8 * 1024 * 1024,
            sizeFormatted: '1.8 MB',
            type: 'Network Diagram',
            status: 'ready',
            vectorChunksCount: 8,
            summary: 'High-resolution diagram illustrating zero-trust cluster network perimeters and mTLS proxies.',
            tags: ['Diagram', 'Security', 'Cluster'],
            createdAt: '2026-10-14T10:00:00Z',
            updatedAt: '2026-10-23T16:20:00Z',
            downloadUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&auto=format&fit=crop&q=80',
            contentPreview: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&auto=format&fit=crop&q=80',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-img-2',
            folderId: 'f-only-me-1',
            workspaceId: 'ws-1',
            name: 'IntelliDocs-Brand-Identity-Mockup.jpg',
            extension: 'jpg',
            sizeBytes: 3.2 * 1024 * 1024,
            sizeFormatted: '3.2 MB',
            type: 'Design Spec',
            status: 'ready',
            vectorChunksCount: 14,
            summary: 'Dark mode typography, color palettes, and glassmorphic elevation styling guidelines.',
            tags: ['Design', 'Brand', 'Mockup'],
            createdAt: '2026-10-18T14:00:00Z',
            updatedAt: '2026-10-24T07:45:00Z',
            downloadUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
            contentPreview: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
      {
        id: 'f-1',
        workspaceId: 'ws-1',
        name: 'Architecture RFCs',
        avatar: 'arch-rfc-avatar',
        iconName: 'Folder',
        description: 'System design proposals, distributed services, and microservice boundaries.',
        isPrivate: false,
        createdAt: '2025-01-16T11:00:00Z',
        updatedAt: '2026-10-23T15:20:00Z',
        creator: {
          id: 'usr-1',
          name: 'Alex River',
          email: 'alex@company.com',
          avatar: MOCK_USERS[0].avatar,
        },
        members: [
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'creator',
            addedAt: '2025-01-16T11:00:00Z',
          },
          {
            userId: 'usr-2',
            name: 'Sarah Chen',
            email: 'sarah.chen@company.com',
            avatar: MOCK_USERS[1].avatar,
            role: 'contributor',
            addedAt: '2025-01-18T14:00:00Z',
          },
          {
            userId: 'usr-4',
            name: 'Marcus Vance',
            email: 'marcus.v@company.com',
            avatar: MOCK_USERS[3].avatar,
            role: 'contributor',
            addedAt: '2025-02-18T10:30:00Z',
          },
          {
            userId: 'usr-3',
            name: 'Elena Rostova',
            email: 'elena.r@company.com',
            avatar: MOCK_USERS[2].avatar,
            role: 'viewer',
            addedAt: '2025-02-20T09:15:00Z',
          },
        ],
        filesCount: 7,
        content: [
          {
            id: 'doc-rfc-1',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-104-Event-Driven-Kafka-Architecture.pdf',
            extension: 'pdf',
            sizeBytes: 3.4 * 1024 * 1024,
            sizeFormatted: '3.4 MB',
            type: 'System RFC',
            status: 'ready',
            vectorChunksCount: 142,
            summary: 'Defines schema registry conventions, dead-letter queues, and exactly-once event processing guarantees.',
            tags: ['RFC', 'Kafka', 'Architecture'],
            createdAt: '2026-09-01T10:00:00Z',
            updatedAt: '2026-10-15T12:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-rfc-2',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-108-Zero-Trust-Mesh-Wireguard.pdf',
            extension: 'pdf',
            sizeBytes: 1.8 * 1024 * 1024,
            sizeFormatted: '1.8 MB',
            type: 'Security RFC',
            status: 'ready',
            vectorChunksCount: 78,
            summary: 'Mutual TLS and Wireguard tunneling specifications across multi-region Kubernetes clusters.',
            tags: ['RFC', 'Security', 'Mesh'],
            createdAt: '2026-09-15T14:30:00Z',
            updatedAt: '2026-10-18T16:20:00Z',
            author: {
              id: 'usr-3',
              name: 'Elena Rostova',
              email: 'elena.r@company.com',
              avatar: MOCK_USERS[2].avatar,
            },
          },
          {
            id: 'doc-rfc-3',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-112-Distributed-Caching-Redis-Cluster.docx',
            extension: 'docx',
            sizeBytes: 940 * 1024,
            sizeFormatted: '940 KB',
            type: 'Infrastructure RFC',
            status: 'ready',
            vectorChunksCount: 45,
            summary: 'High availability Redis Sentinel topologies, cache invalidation stampede mitigation, and TTL policies.',
            tags: ['RFC', 'Redis', 'Caching'],
            createdAt: '2026-10-04T09:15:00Z',
            updatedAt: '2026-10-21T11:45:00Z',
            author: {
              id: 'usr-4',
              name: 'Marcus Vance',
              email: 'marcus.v@company.com',
              avatar: MOCK_USERS[3].avatar,
            },
          },
          {
            id: 'doc-rfc-4',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-115-Hybrid-Search-Vector-BM25.md',
            extension: 'md',
            sizeBytes: 68 * 1024,
            sizeFormatted: '68.0 KB',
            type: 'AI Search RFC',
            status: 'ready',
            vectorChunksCount: 29,
            summary: 'Reciprocal Rank Fusion (RRF) math for unifying dense vector embeddings with sparse BM25 token frequencies.',
            tags: ['RFC', 'Search', 'RAG'],
            createdAt: '2026-10-10T15:00:00Z',
            updatedAt: '2026-10-23T14:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-rfc-5',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-118-Edge-WebAssembly-Plugin-Engine.pdf',
            extension: 'pdf',
            sizeBytes: 2.7 * 1024 * 1024,
            sizeFormatted: '2.7 MB',
            type: 'System RFC',
            status: 'ready',
            vectorChunksCount: 110,
            summary: 'Sandboxing custom tenant logic using Extism and Wasmtime runtime containers with zero host escalation.',
            tags: ['RFC', 'WASM', 'Extensibility'],
            createdAt: '2026-10-18T10:45:00Z',
            updatedAt: '2026-10-23T17:10:00Z',
            author: {
              id: 'usr-2',
              name: 'Sarah Chen',
              email: 'sarah.chen@company.com',
              avatar: MOCK_USERS[1].avatar,
            },
          },
          {
            id: 'doc-rfc-img-1',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-101-Distributed-System-Physical-Nodes.png',
            extension: 'png',
            sizeBytes: 2.4 * 1024 * 1024,
            sizeFormatted: '2.4 MB',
            type: 'Architecture Diagram',
            status: 'ready',
            vectorChunksCount: 10,
            summary: 'Visual topology of multi-region Cassandra rings, Redis clusters, and proxy gateways.',
            tags: ['RFC', 'Diagram', 'Cassandra'],
            createdAt: '2026-09-02T11:00:00Z',
            updatedAt: '2026-10-22T09:30:00Z',
            downloadUrl: 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=800&auto=format&fit=crop&q=80',
            contentPreview: 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=800&auto=format&fit=crop&q=80',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-rfc-img-2',
            folderId: 'f-1',
            workspaceId: 'ws-1',
            name: 'RFC-109-Kubernetes-Ingress-Controller-Diagram.webp',
            extension: 'webp',
            sizeBytes: 1.2 * 1024 * 1024,
            sizeFormatted: '1.2 MB',
            type: 'Infrastructure Diagram',
            status: 'ready',
            vectorChunksCount: 6,
            summary: 'Traefik edge ingress routing, rate limiting algorithms, and circuit breaker flowcharts.',
            tags: ['RFC', 'Kubernetes', 'Ingress'],
            createdAt: '2026-10-12T14:15:00Z',
            updatedAt: '2026-10-24T06:20:00Z',
            downloadUrl: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&auto=format&fit=crop&q=80',
            contentPreview: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&auto=format&fit=crop&q=80',
            author: {
              id: 'usr-4',
              name: 'Marcus Vance',
              email: 'marcus.v@company.com',
              avatar: MOCK_USERS[3].avatar,
            },
          },
        ],
      },
      {
        id: 'f-2',
        workspaceId: 'ws-1',
        name: 'API Specifications & Schemas',
        avatar: 'api-specs-avatar',
        iconName: 'FileCode',
        description: 'OpenAPI 3.1 definitions, GraphQL types, and gRPC protos.',
        isPrivate: false,
        createdAt: '2025-01-20T10:00:00Z',
        updatedAt: '2026-10-22T14:10:00Z',
        creator: {
          id: 'usr-4',
          name: 'Marcus Vance',
          email: 'marcus.v@company.com',
          avatar: MOCK_USERS[3].avatar,
        },
        members: [
          {
            userId: 'usr-4',
            name: 'Marcus Vance',
            email: 'marcus.v@company.com',
            avatar: MOCK_USERS[3].avatar,
            role: 'creator',
            addedAt: '2025-01-20T10:00:00Z',
          },
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'contributor',
            addedAt: '2025-01-20T10:30:00Z',
          },
          {
            userId: 'usr-2',
            name: 'Sarah Chen',
            email: 'sarah.chen@company.com',
            avatar: MOCK_USERS[1].avatar,
            role: 'viewer',
            addedAt: '2025-01-22T11:00:00Z',
          },
        ],
        filesCount: 3,
        content: [
          {
            id: 'doc-api-1',
            folderId: 'f-2',
            workspaceId: 'ws-1',
            name: 'Gateway-Public-OpenAPI-v3.1.json',
            extension: 'json',
            sizeBytes: 420 * 1024,
            sizeFormatted: '420 KB',
            type: 'OpenAPI Schema',
            status: 'ready',
            vectorChunksCount: 34,
            summary: 'REST endpoints for tenant onboarding, workspace creation, and semantic querying APIs.',
            tags: ['OpenAPI', 'REST', 'Public'],
            createdAt: '2026-08-10T09:00:00Z',
            updatedAt: '2026-10-20T16:00:00Z',
            author: {
              id: 'usr-4',
              name: 'Marcus Vance',
              email: 'marcus.v@company.com',
              avatar: MOCK_USERS[3].avatar,
            },
          },
          {
            id: 'doc-api-2',
            folderId: 'f-2',
            workspaceId: 'ws-1',
            name: 'Federated-GraphQL-Supergraph.graphql',
            extension: 'txt',
            sizeBytes: 180 * 1024,
            sizeFormatted: '180 KB',
            type: 'GraphQL Schema',
            status: 'ready',
            vectorChunksCount: 16,
            summary: 'Apollo Federation schema connecting User Service, Document Service, and Vector Index clusters.',
            tags: ['GraphQL', 'Federation'],
            createdAt: '2026-09-05T11:30:00Z',
            updatedAt: '2026-10-19T13:45:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-api-3',
            folderId: 'f-2',
            workspaceId: 'ws-1',
            name: 'Vector-Inference-RPC-Protobuf.proto',
            extension: 'txt',
            sizeBytes: 95 * 1024,
            sizeFormatted: '95 KB',
            type: 'Protobuf Spec',
            status: 'ready',
            vectorChunksCount: 8,
            summary: 'High-speed gRPC streaming protocol buffers for chunk vectors and rerank scoring.',
            tags: ['gRPC', 'Protobuf', 'Vectors'],
            createdAt: '2026-10-01T15:20:00Z',
            updatedAt: '2026-10-21T18:00:00Z',
            author: {
              id: 'usr-4',
              name: 'Marcus Vance',
              email: 'marcus.v@company.com',
              avatar: MOCK_USERS[3].avatar,
            },
          },
        ],
      },
      {
        id: 'f-3',
        workspaceId: 'ws-1',
        name: 'Database & Migration Plans',
        avatar: 'db-avatar',
        iconName: 'Database',
        description: 'PostgreSQL schemas, partition strategies, and indexing runbooks.',
        isPrivate: false,
        createdAt: '2025-01-25T14:00:00Z',
        updatedAt: '2026-10-18T10:00:00Z',
        creator: {
          id: 'usr-4',
          name: 'Marcus Vance',
          email: 'marcus.v@company.com',
          avatar: MOCK_USERS[3].avatar,
        },
        members: [
          {
            userId: 'usr-4',
            name: 'Marcus Vance',
            email: 'marcus.v@company.com',
            avatar: MOCK_USERS[3].avatar,
            role: 'creator',
            addedAt: '2025-01-25T14:00:00Z',
          },
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'contributor',
            addedAt: '2025-01-25T15:00:00Z',
          },
        ],
        filesCount: 2,
        content: [
          {
            id: 'doc-db-1',
            folderId: 'f-3',
            workspaceId: 'ws-1',
            name: 'PostgreSQL-pgvector-HNSW-Index-Benchmarks.pdf',
            extension: 'pdf',
            sizeBytes: 1.4 * 1024 * 1024,
            sizeFormatted: '1.4 MB',
            type: 'Database Whitepaper',
            status: 'ready',
            vectorChunksCount: 62,
            summary: 'Empirical comparison between IVFFlat and HNSW cosine distance indexing across 10M vectors.',
            tags: ['PostgreSQL', 'pgvector', 'HNSW'],
            createdAt: '2026-09-18T16:00:00Z',
            updatedAt: '2026-10-15T12:00:00Z',
            author: {
              id: 'usr-4',
              name: 'Marcus Vance',
              email: 'marcus.v@company.com',
              avatar: MOCK_USERS[3].avatar,
            },
          },
          {
            id: 'doc-db-2',
            folderId: 'f-3',
            workspaceId: 'ws-1',
            name: 'Multi-Tenant-Schema-Isolation-Runbook.md',
            extension: 'md',
            sizeBytes: 44 * 1024,
            sizeFormatted: '44 KB',
            type: 'Runbook',
            status: 'ready',
            vectorChunksCount: 18,
            summary: 'PostgreSQL Row Level Security (RLS) policies enforcing zero data leak across tenant IDs.',
            tags: ['RLS', 'Security', 'Database'],
            createdAt: '2026-10-05T09:30:00Z',
            updatedAt: '2026-10-18T10:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
      {
        id: 'f-4',
        workspaceId: 'ws-1',
        name: 'Security Audit & ISO-27001',
        avatar: 'sec-avatar',
        iconName: 'Shield',
        description: 'Third-party pentest findings, secrets rotation, and audit evidence.',
        isPrivate: false,
        createdAt: '2025-02-05T12:00:00Z',
        updatedAt: '2026-10-20T17:30:00Z',
        creator: {
          id: 'usr-3',
          name: 'Elena Rostova',
          email: 'elena.r@company.com',
          avatar: MOCK_USERS[2].avatar,
        },
        members: [
          {
            userId: 'usr-3',
            name: 'Elena Rostova',
            email: 'elena.r@company.com',
            avatar: MOCK_USERS[2].avatar,
            role: 'creator',
            addedAt: '2025-02-05T12:00:00Z',
          },
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'contributor',
            addedAt: '2025-02-06T10:00:00Z',
          },
          {
            userId: 'usr-2',
            name: 'Sarah Chen',
            email: 'sarah.chen@company.com',
            avatar: MOCK_USERS[1].avatar,
            role: 'viewer',
            addedAt: '2025-02-06T11:00:00Z',
          },
        ],
        filesCount: 2,
        content: [
          {
            id: 'doc-sec-1',
            folderId: 'f-4',
            workspaceId: 'ws-1',
            name: 'SOC-2-Type-II-Annual-Audit-Report-2026.pdf',
            extension: 'pdf',
            sizeBytes: 4.8 * 1024 * 1024,
            sizeFormatted: '4.8 MB',
            type: 'Audit Evidence',
            status: 'ready',
            vectorChunksCount: 210,
            summary: 'Comprehensive audit results verifying data protection, continuous monitoring, and intrusion detection.',
            tags: ['SOC2', 'Audit', 'Compliance'],
            createdAt: '2026-08-30T10:00:00Z',
            updatedAt: '2026-10-10T14:00:00Z',
            author: {
              id: 'usr-3',
              name: 'Elena Rostova',
              email: 'elena.r@company.com',
              avatar: MOCK_USERS[2].avatar,
            },
          },
          {
            id: 'doc-sec-2',
            folderId: 'f-4',
            workspaceId: 'ws-1',
            name: 'KMS-Envelope-Encryption-Key-Rotation-Spec.md',
            extension: 'md',
            sizeBytes: 52 * 1024,
            sizeFormatted: '52 KB',
            type: 'Security Spec',
            status: 'ready',
            vectorChunksCount: 22,
            summary: 'Automated 90-day AWS KMS customer managed key (CMK) envelope encryption rotation architecture.',
            tags: ['KMS', 'Encryption', 'Keys'],
            createdAt: '2026-09-22T13:40:00Z',
            updatedAt: '2026-10-20T17:30:00Z',
            author: {
              id: 'usr-3',
              name: 'Elena Rostova',
              email: 'elena.r@company.com',
              avatar: MOCK_USERS[2].avatar,
            },
          },
        ],
      },
    ],
  },
  {
    id: 'ws-2',
    ownerId: 'usr-1',
    name: 'AI & Research Platform',
    slug: 'ai-research',
    description: 'Experimental workspace for LLM fine-tuning, embedding benchmarks, chunk size analysis, and agent workflows.',
    avatar: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=150&auto=format&fit=crop&q=80',
    iconName: 'Sparkles',
    color: {
      gradient: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600',
      bgSoft: 'bg-emerald-500/15',
      text: 'text-emerald-500 dark:text-emerald-400',
      border: 'border-emerald-500/30',
      activeGlow: 'ring-2 ring-emerald-500/60 shadow-md shadow-emerald-500/25',
    },
    plan: 'Pro Tenant',
    storageQuotaBytes: 100 * 1024 * 1024 * 1024, // 100 GB
    storageUsedBytes: 24.8 * 1024 * 1024 * 1024, // 24.8 GB
    createdAt: '2025-03-01T10:00:00Z',
    updatedAt: '2026-10-24T11:00:00Z',
    members: [
      {
        userId: 'usr-1',
        name: 'Alex River',
        email: 'alex@company.com',
        avatar: MOCK_USERS[0].avatar,
        workspaceRole: 'creator',
        joinedAt: '2025-03-01T10:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-5',
        name: 'Devon Miles',
        email: 'devon.m@company.com',
        avatar: MOCK_USERS[4].avatar,
        workspaceRole: 'admin',
        joinedAt: '2025-03-02T11:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-2',
        name: 'Sarah Chen',
        email: 'sarah.chen@company.com',
        avatar: MOCK_USERS[1].avatar,
        workspaceRole: 'member',
        joinedAt: '2025-03-05T14:00:00Z',
        status: 'active',
      },
    ],
    folders: [
      {
        id: 'f-only-me-2',
        workspaceId: 'ws-2',
        name: 'Only me',
        avatar: 'lock-avatar',
        iconName: 'Lock',
        description: 'Personal confidential notes, encrypted research drafts, and private documents only accessible to you.',
        isPrivate: true,
        createdAt: '2025-03-01T10:05:00Z',
        updatedAt: '2026-10-23T19:00:00Z',
        creator: {
          id: 'usr-1',
          name: 'Alex River',
          email: 'alex@company.com',
          avatar: MOCK_USERS[0].avatar,
        },
        members: [
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'creator',
            addedAt: '2025-03-01T10:05:00Z',
          },
        ],
        filesCount: 2,
        content: [
          {
            id: 'doc-om-ai-1',
            folderId: 'f-only-me-2',
            workspaceId: 'ws-2',
            name: 'Proprietary-Prompt-Heuristics-Weights.json',
            extension: 'json',
            sizeBytes: 38 * 1024,
            sizeFormatted: '38 KB',
            type: 'Model Weights Config',
            status: 'ready',
            vectorChunksCount: 14,
            summary: 'Confidential prompt injection safeguards and token penalization coefficients.',
            tags: ['Private', 'Weights', 'LLM'],
            createdAt: '2026-10-10T12:00:00Z',
            updatedAt: '2026-10-23T19:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
          {
            id: 'doc-om-ai-2',
            folderId: 'f-only-me-2',
            workspaceId: 'ws-2',
            name: 'Next-Gen-Reasoning-Agent-Architecture-Rough.md',
            extension: 'md',
            sizeBytes: 19 * 1024,
            sizeFormatted: '19.4 KB',
            type: 'Research Draft',
            status: 'ready',
            vectorChunksCount: 9,
            summary: 'Recursive self-refinement loops and tree-of-thought verification for long documents.',
            tags: ['Agents', 'TreeOfThought'],
            createdAt: '2026-10-14T08:30:00Z',
            updatedAt: '2026-10-21T11:20:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
      {
        id: 'f-201',
        workspaceId: 'ws-2',
        name: 'LLM Embedding & RAG Pipelines',
        avatar: 'rag-avatar',
        iconName: 'Cpu',
        description: 'Chunking strategies, dense-sparse reranking, and citation accuracy metrics.',
        isPrivate: false,
        createdAt: '2025-03-05T09:00:00Z',
        updatedAt: '2026-10-24T10:15:00Z',
        creator: {
          id: 'usr-5',
          name: 'Devon Miles',
          email: 'devon.m@company.com',
          avatar: MOCK_USERS[4].avatar,
        },
        members: [
          {
            userId: 'usr-5',
            name: 'Devon Miles',
            email: 'devon.m@company.com',
            avatar: MOCK_USERS[4].avatar,
            role: 'creator',
            addedAt: '2025-03-05T09:00:00Z',
          },
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'contributor',
            addedAt: '2025-03-05T09:30:00Z',
          },
          {
            userId: 'usr-2',
            name: 'Sarah Chen',
            email: 'sarah.chen@company.com',
            avatar: MOCK_USERS[1].avatar,
            role: 'viewer',
            addedAt: '2025-03-10T14:00:00Z',
          },
        ],
        filesCount: 3,
        content: [
          {
            id: 'doc-rag-1',
            folderId: 'f-201',
            workspaceId: 'ws-2',
            name: 'Contextual-Retrieval-Evaluation-Benchmark.pdf',
            extension: 'pdf',
            sizeBytes: 2.9 * 1024 * 1024,
            sizeFormatted: '2.9 MB',
            type: 'Research Whitepaper',
            status: 'ready',
            vectorChunksCount: 135,
            summary: 'Evaluation of document-level chunk prefixes yielding a 49% reduction in failed retrieval queries.',
            tags: ['RAG', 'Retrieval', 'Evaluation'],
            createdAt: '2026-09-10T11:00:00Z',
            updatedAt: '2026-10-20T15:00:00Z',
            author: {
              id: 'usr-5',
              name: 'Devon Miles',
              email: 'devon.m@company.com',
              avatar: MOCK_USERS[4].avatar,
            },
          },
          {
            id: 'doc-rag-2',
            folderId: 'f-201',
            workspaceId: 'ws-2',
            name: 'Cohere-v3-vs-BGE-Reranker-Comparison.xlsx',
            extension: 'xlsx',
            sizeBytes: 680 * 1024,
            sizeFormatted: '680 KB',
            type: 'Data Spreadsheet',
            status: 'ready',
            vectorChunksCount: 42,
            summary: 'Latency vs NDCG@10 scores across 50,000 engineering technical questions.',
            tags: ['Reranker', 'NDCG', 'Benchmarks'],
            createdAt: '2026-10-01T13:45:00Z',
            updatedAt: '2026-10-22T09:10:00Z',
            author: {
              id: 'usr-5',
              name: 'Devon Miles',
              email: 'devon.m@company.com',
              avatar: MOCK_USERS[4].avatar,
            },
          },
          {
            id: 'doc-rag-3',
            folderId: 'f-201',
            workspaceId: 'ws-2',
            name: 'Semantic-Chunking-Dynamic-Breakpoint-Heuristic.md',
            extension: 'md',
            sizeBytes: 34 * 1024,
            sizeFormatted: '34.2 KB',
            type: 'Technical Note',
            status: 'ready',
            vectorChunksCount: 15,
            summary: 'Mathematical formulation using cosine distance derivatives between sliding sentences for adaptive boundaries.',
            tags: ['Chunking', 'Semantics', 'Heuristics'],
            createdAt: '2026-10-12T16:20:00Z',
            updatedAt: '2026-10-24T10:15:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
    ],
  },
  {
    id: 'ws-3',
    ownerId: 'usr-3',
    name: 'Compliance & Security Vault',
    slug: 'security-vault',
    description: 'Audited space for regulatory evidence, penetration test logs, cryptographic keys, and vulnerability advisories.',
    avatar: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=150&auto=format&fit=crop&q=80',
    iconName: 'ShieldCheck',
    color: {
      gradient: 'bg-gradient-to-br from-amber-500 via-orange-500 to-red-600',
      bgSoft: 'bg-amber-500/15',
      text: 'text-amber-500 dark:text-amber-400',
      border: 'border-amber-500/30',
      activeGlow: 'ring-2 ring-orange-500/60 shadow-md shadow-orange-500/25',
    },
    plan: 'Enterprise Tenant',
    storageQuotaBytes: 150 * 1024 * 1024 * 1024, // 150 GB
    storageUsedBytes: 38.6 * 1024 * 1024 * 1024, // 38.6 GB
    createdAt: '2025-02-01T08:00:00Z',
    updatedAt: '2026-10-24T09:00:00Z',
    members: [
      {
        userId: 'usr-3',
        name: 'Elena Rostova',
        email: 'elena.r@company.com',
        avatar: MOCK_USERS[2].avatar,
        workspaceRole: 'creator',
        joinedAt: '2025-02-01T08:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-1',
        name: 'Alex River',
        email: 'alex@company.com',
        avatar: MOCK_USERS[0].avatar,
        workspaceRole: 'admin',
        joinedAt: '2025-02-02T10:00:00Z',
        status: 'active',
      },
      {
        userId: 'usr-2',
        name: 'Sarah Chen',
        email: 'sarah.chen@company.com',
        avatar: MOCK_USERS[1].avatar,
        workspaceRole: 'member',
        joinedAt: '2025-02-05T12:00:00Z',
        status: 'active',
      },
    ],
    folders: [
      {
        id: 'f-only-me-3',
        workspaceId: 'ws-3',
        name: 'Only me',
        avatar: 'lock-avatar',
        iconName: 'Lock',
        description: 'Personal confidential notes, encrypted research drafts, and private documents only accessible to you.',
        isPrivate: true,
        createdAt: '2025-02-01T08:05:00Z',
        updatedAt: '2026-10-22T16:00:00Z',
        creator: {
          id: 'usr-1',
          name: 'Alex River',
          email: 'alex@company.com',
          avatar: MOCK_USERS[0].avatar,
        },
        members: [
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'creator',
            addedAt: '2025-02-01T08:05:00Z',
          },
        ],
        filesCount: 1,
        content: [
          {
            id: 'doc-om-sec-1',
            folderId: 'f-only-me-3',
            workspaceId: 'ws-3',
            name: 'Disaster-Recovery-Offline-Passphrases.md',
            extension: 'md',
            sizeBytes: 8 * 1024,
            sizeFormatted: '8.2 KB',
            type: 'Emergency Protocol',
            status: 'ready',
            vectorChunksCount: 4,
            summary: 'Shamir Secret Sharing polynomial split shards for cold storage offline activation.',
            tags: ['DisasterRecovery', 'Passphrases', 'ColdStorage'],
            createdAt: '2026-08-14T10:00:00Z',
            updatedAt: '2026-10-22T16:00:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
      {
        id: 'f-301',
        workspaceId: 'ws-3',
        name: 'HIPAA & GDPR Compliance Specs',
        avatar: 'hipaa-avatar',
        iconName: 'Shield',
        description: 'Data redaction guidelines, right-to-be-forgotten vector purge hooks, and audit trails.',
        isPrivate: false,
        createdAt: '2025-02-08T11:00:00Z',
        updatedAt: '2026-10-23T14:40:00Z',
        creator: {
          id: 'usr-3',
          name: 'Elena Rostova',
          email: 'elena.r@company.com',
          avatar: MOCK_USERS[2].avatar,
        },
        members: [
          {
            userId: 'usr-3',
            name: 'Elena Rostova',
            email: 'elena.r@company.com',
            avatar: MOCK_USERS[2].avatar,
            role: 'creator',
            addedAt: '2025-02-08T11:00:00Z',
          },
          {
            userId: 'usr-1',
            name: 'Alex River',
            email: 'alex@company.com',
            avatar: MOCK_USERS[0].avatar,
            role: 'contributor',
            addedAt: '2025-02-08T11:30:00Z',
          },
          {
            userId: 'usr-2',
            name: 'Sarah Chen',
            email: 'sarah.chen@company.com',
            avatar: MOCK_USERS[1].avatar,
            role: 'viewer',
            addedAt: '2025-02-10T14:00:00Z',
          },
        ],
        filesCount: 2,
        content: [
          {
            id: 'doc-hipaa-1',
            folderId: 'f-301',
            workspaceId: 'ws-3',
            name: 'GDPR-Article-17-Vector-De-identification-Spec.pdf',
            extension: 'pdf',
            sizeBytes: 1.9 * 1024 * 1024,
            sizeFormatted: '1.9 MB',
            type: 'Compliance Spec',
            status: 'ready',
            vectorChunksCount: 88,
            summary: 'Deterministic reverse-lookup erasure protocols ensuring deleted embeddings cannot be reconstructed.',
            tags: ['GDPR', 'Compliance', 'Privacy'],
            createdAt: '2026-09-08T09:15:00Z',
            updatedAt: '2026-10-18T11:00:00Z',
            author: {
              id: 'usr-3',
              name: 'Elena Rostova',
              email: 'elena.r@company.com',
              avatar: MOCK_USERS[2].avatar,
            },
          },
          {
            id: 'doc-hipaa-2',
            folderId: 'f-301',
            workspaceId: 'ws-3',
            name: 'Automated-PII-Masking-Ingestion-Filter.json',
            extension: 'json',
            sizeBytes: 86 * 1024,
            sizeFormatted: '86 KB',
            type: 'Filter Ruleset',
            status: 'ready',
            vectorChunksCount: 12,
            summary: 'Regex and Named Entity Recognition (NER) rules for scrubing SSNs, credit cards, and addresses before vector storage.',
            tags: ['PII', 'NER', 'Filters'],
            createdAt: '2026-09-25T14:00:00Z',
            updatedAt: '2026-10-23T14:40:00Z',
            author: {
              id: 'usr-1',
              name: 'Alex River',
              email: 'alex@company.com',
              avatar: MOCK_USERS[0].avatar,
            },
          },
        ],
      },
    ],
  },
]

// Link users with their workspaces
export const MOCK_USERS_WITH_WORKSPACES: UserWithWorkspaces[] = MOCK_USERS.map((user) => ({
  ...user,
  workspaces: MOCK_WORKSPACES.filter((ws) =>
    ws.members.some((m) => m.userId === user.id)
  ),
}))

// ============================================================================
// DATABASE HELPER OPERATIONS (MOCK DB CLASS)
// ============================================================================

class MockDatabaseService {
  private users: UserAccount[] = [...MOCK_USERS]
  private workspaces: Workspace[] = [...MOCK_WORKSPACES]

  // User queries
  getUsers(): UserAccount[] {
    return this.users
  }

  getUserById(id: string): UserAccount | undefined {
    return this.users.find((u) => u.id === id)
  }

  getUserByEmail(email: string): UserAccount | undefined {
    return this.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
  }

  private currentUserId: string = 'usr-1'

  setCurrentUser(userIdOrAccount: string | UserAccount): void {
    const id = typeof userIdOrAccount === 'string' ? userIdOrAccount : userIdOrAccount.id
    this.currentUserId = id
  }

  getCurrentUser(): UserAccount {
    return this.users.find((u) => u.id === this.currentUserId) || this.users[0]
  }

  validateCredentials(email: string, password?: string): UserAccount | null {
    const user = this.getUserByEmail(email)
    if (!user) return null
    // If password provided, validate match
    if (password && user.password !== password) {
      return null
    }
    this.currentUserId = user.id
    return user
  }

  // Workspace queries
  getWorkspaces(): Workspace[] {
    return this.workspaces
  }

  getWorkspacesByUserId(userId: string): Workspace[] {
    return this.workspaces.filter((w) =>
      w.members.some((m) => m.userId === userId)
    )
  }

  getWorkspaceById(workspaceId: string): Workspace | undefined {
    return this.workspaces.find((w) => w.id === workspaceId)
  }

  getWorkspaceMembers(workspaceId: string): WorkspaceMember[] {
    const ws = this.getWorkspaceById(workspaceId)
    return ws ? ws.members : []
  }

  // Folder queries
  getFoldersByWorkspaceId(workspaceId: string): WorkspaceFolder[] {
    const ws = this.getWorkspaceById(workspaceId)
    return ws ? ws.folders : []
  }

  getFolderById(folderId: string): WorkspaceFolder | undefined {
    for (const ws of this.workspaces) {
      const folder = ws.folders.find((f) => f.id === folderId)
      if (folder) return folder
    }
    return undefined
  }

  /**
   * Returns the "Only me" private folder in a workspace (guaranteed fallback)
   */
  getOnlyMeFolder(workspaceIdOrWs: string | Workspace): WorkspaceFolder {
    const ws =
      typeof workspaceIdOrWs === 'string'
        ? this.getWorkspaceById(workspaceIdOrWs)
        : workspaceIdOrWs

    if (!ws) {
      return this.workspaces[0].folders[0]
    }

    const onlyMe = ws.folders.find((f) => f.isPrivate || f.name.toLowerCase() === 'only me')
    return onlyMe || ws.folders[0]
  }

  getFolderMembers(folderId: string): FolderMember[] {
    const folder = this.getFolderById(folderId)
    return folder ? folder.members : []
  }

  getFolderContent(folderId: string): DocumentItem[] {
    const folder = this.getFolderById(folderId)
    return folder ? folder.content : []
  }

  getDocumentById(documentId: string): DocumentItem | undefined {
    for (const ws of this.workspaces) {
      for (const folder of ws.folders) {
        const doc = folder.content.find((d) => d.id === documentId)
        if (doc) return doc
      }
    }
    return undefined
  }

  // Search queries
  searchDocuments(query: string, workspaceId?: string): DocumentItem[] {
    const q = query.toLowerCase().trim()
    if (!q) return []

    const targetWorkspaces = workspaceId
      ? this.workspaces.filter((w) => w.id === workspaceId)
      : this.workspaces

    const results: DocumentItem[] = []
    for (const ws of targetWorkspaces) {
      for (const folder of ws.folders) {
        for (const doc of folder.content) {
          if (
            doc.name.toLowerCase().includes(q) ||
            doc.summary.toLowerCase().includes(q) ||
            doc.tags.some((t) => t.toLowerCase().includes(q))
          ) {
            results.push(doc)
          }
        }
      }
    }
    return results
  }

  // Mutations
  createFolder(
    workspaceId: string,
    folderData: {
      name: string
      description: string
      isPrivate?: boolean
      creatorId: string
    }
  ): WorkspaceFolder | null {
    const ws = this.getWorkspaceById(workspaceId)
    const creator = this.getUserById(folderData.creatorId) || this.getCurrentUser()
    if (!ws) return null

    const newFolder: WorkspaceFolder = {
      id: `f-${Date.now()}`,
      workspaceId,
      name: folderData.name,
      description: folderData.description,
      isPrivate: Boolean(folderData.isPrivate),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creator: {
        id: creator.id,
        name: creator.name,
        email: creator.email,
        avatar: creator.avatar,
      },
      members: [
        {
          userId: creator.id,
          name: creator.name,
          email: creator.email,
          avatar: creator.avatar,
          role: 'creator',
          addedAt: new Date().toISOString(),
        },
      ],
      filesCount: 0,
      content: [],
    }

    ws.folders.push(newFolder)
    return newFolder
  }

  addDocumentToFolder(
    folderId: string,
    docData: {
      name: string
      extension: string
      sizeBytes: number
      type: string
      summary: string
      tags: string[]
      authorId: string
    }
  ): DocumentItem | null {
    const folder = this.getFolderById(folderId)
    const author = this.getUserById(docData.authorId) || this.getCurrentUser()
    if (!folder) return null

    const sizeMB = (docData.sizeBytes / (1024 * 1024)).toFixed(1)
    const newDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      folderId,
      workspaceId: folder.workspaceId,
      name: docData.name,
      extension: docData.extension,
      sizeBytes: docData.sizeBytes,
      sizeFormatted: `${sizeMB} MB`,
      type: docData.type,
      status: 'ready',
      vectorChunksCount: Math.ceil(docData.sizeBytes / (25 * 1024)),
      summary: docData.summary,
      tags: docData.tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      author: {
        id: author.id,
        name: author.name,
        email: author.email,
        avatar: author.avatar,
      },
    }

    folder.content.unshift(newDoc)
    folder.filesCount = folder.content.length
    return newDoc
  }

  addMemberToFolder(
    folderId: string,
    userId: string,
    role: FolderMemberRole
  ): FolderMember | null {
    const folder = this.getFolderById(folderId)
    const user = this.getUserById(userId)
    if (!folder || !user) return null

    const existing = folder.members.find((m) => m.userId === userId)
    if (existing) {
      existing.role = role
      return existing
    }

    const newMember: FolderMember = {
      userId: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role,
      addedAt: new Date().toISOString(),
    }
    folder.members.push(newMember)
    return newMember
  }

  /**
   * Get a user's role in a specific workspace: 'creator' | 'admin' | 'member' | null
   */
  getUserRoleInWorkspace(userId: string, workspaceId: string): WorkspaceRole | null {
    const ws = this.getWorkspaceById(workspaceId)
    if (!ws) return null
    if (ws.ownerId === userId) return 'creator'
    const member = ws.members.find((m) => m.userId === userId)
    if (!member) return null
    if (member.workspaceRole === 'creator' || member.workspaceRole === 'admin' || member.workspaceRole === 'member') {
      return member.workspaceRole
    }
    return 'member'
  }

  /**
   * Return only those folders within a workspace in which the user is a member, creator, or personal only-me folder.
   */
  getUserFoldersInWorkspace(userId: string, workspaceId: string): WorkspaceFolder[] {
    const ws = this.getWorkspaceById(workspaceId)
    if (!ws) return []
    
    return ws.folders.filter((folder) => {
      // If folder is an "Only me" private folder, check if it belongs to this user
      if (folder.isPrivate && folder.name.toLowerCase().includes('only me')) {
        return folder.creator.id === userId || folder.members.some((m) => m.userId === userId)
      }
      // Check if user is a direct folder member or the folder creator
      const isMember = folder.members.some((m) => m.userId === userId)
      const isCreator = folder.creator.id === userId
      return isMember || isCreator
    })
  }

  /**
   * Get all workspaces accessible by a user with role and accessible folder counts
   */
  getUserWorkspacesWithMeta(userId: string): Array<Workspace & { currentUserRole: WorkspaceRole; accessibleFoldersCount: number }> {
    const userWorkspaces = this.getWorkspacesByUserId(userId)
    return userWorkspaces.map((ws) => {
      const role = this.getUserRoleInWorkspace(userId, ws.id) || 'member'
      const accessibleFolders = this.getUserFoldersInWorkspace(userId, ws.id)
      return {
        ...ws,
        currentUserRole: role,
        accessibleFoldersCount: accessibleFolders.length,
      }
    })
  }

  /**
   * Get a workspace with user-specific accessible folders and computed role
   */
  getWorkspaceWithUserMeta(workspaceId: string, userId: string): (Workspace & { currentUserRole: WorkspaceRole; accessibleFolders: WorkspaceFolder[] }) | null {
    const ws = this.getWorkspaceById(workspaceId)
    if (!ws) return null
    const role = this.getUserRoleInWorkspace(userId, workspaceId) || 'member'
    const accessibleFolders = this.getUserFoldersInWorkspace(userId, workspaceId)
    return {
      ...ws,
      currentUserRole: role,
      accessibleFolders,
    }
  }

  /**
   * Delete a workspace - ONLY permitted if the user is the creator of the workspace
   */
  deleteWorkspace(workspaceId: string, userId: string): { success: boolean; message: string } {
    const wsIndex = this.workspaces.findIndex((w) => w.id === workspaceId)
    if (wsIndex === -1) {
      return { success: false, message: 'Workspace not found.' }
    }

    const ws = this.workspaces[wsIndex]
    const role = this.getUserRoleInWorkspace(userId, workspaceId)
    if (role !== 'creator' && ws.ownerId !== userId) {
      return {
        success: false,
        message: 'Permission denied: Only the workspace creator can delete this workspace.',
      }
    }

    this.workspaces.splice(wsIndex, 1)
    return { success: true, message: `Workspace "${ws.name}" was successfully deleted.` }
  }

  /**
   * Leave a workspace - Anyone can leave at any time
   */
  leaveWorkspace(workspaceId: string, userId: string): { success: boolean; message: string } {
    const ws = this.getWorkspaceById(workspaceId)
    if (!ws) {
      return { success: false, message: 'Workspace not found.' }
    }

    const memberIndex = ws.members.findIndex((m) => m.userId === userId)
    if (memberIndex === -1) {
      return { success: false, message: 'You are not a member of this workspace.' }
    }

    // Remove member from workspace
    ws.members.splice(memberIndex, 1)

    // Also remove from any folder memberships within this workspace
    for (const folder of ws.folders) {
      const folderMemIdx = folder.members.findIndex((m) => m.userId === userId)
      if (folderMemIdx !== -1) {
        folder.members.splice(folderMemIdx, 1)
      }
    }

    // If creator left and other members exist, transfer creator role to next member
    if (ws.ownerId === userId && ws.members.length > 0) {
      ws.ownerId = ws.members[0].userId
      ws.members[0].workspaceRole = 'creator'
    }

    return { success: true, message: `You have successfully left "${ws.name}".` }
  }
}

// Singleton database export
export const mockDb = new MockDatabaseService()

export default mockDb
