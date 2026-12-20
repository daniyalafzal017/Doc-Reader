import { MeetingService } from '../../meetings/meeting.service.js'
import {
  asString,
  normalizeResourceId,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for all Meeting operations.
 */
export const meetingTools: AgentToolHandler[] = [
  {
    name: 'list_meetings',
    domain: 'meetings',
    description: 'List meetings in a workspace (defaults to the current workspace).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (optional, defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
        limit: { type: 'number', description: 'Max meetings to return (default 20).' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20))
      const res = await MeetingService.list(
        wsRef.id,
        { page: 1, limit, offset: 0 },
        ctx.userId
      )
      const meetings = res.data.map((m) => ({
        id: m.id,
        title: m.title,
        isLive: m.isLive,
        participantsCount: m.participantsCount,
        roomUri: m.roomUri,
        hostName: m.host?.name,
        createdAt: m.createdAt,
      }))
      return {
        success: true,
        summary: `Found ${meetings.length} meeting${meetings.length === 1 ? '' : 's'}.`,
        data: { workspaceId: wsRef.id, total: res.pagination.total, meetings },
      }
    },
  },

  {
    name: 'create_meeting',
    domain: 'meetings',
    description: 'Start/create a new live meeting in a workspace and notify workspace members.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Title of the meeting (e.g. "Sprint Kickoff").' },
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
      },
      required: ['title'],
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const title = asString(args.title) || 'Live Workspace Huddle'
      const meeting = await MeetingService.create(
        { workspaceId: wsRef.id, title },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Started meeting "${meeting.title}" (${meeting.id}).`,
        data: {
          id: meeting.id,
          workspaceId: meeting.workspaceId,
          title: meeting.title,
          roomUri: meeting.roomUri,
          isLive: meeting.isLive,
        },
        affectedDomains: ['meetings', 'notifications'],
        navigationHint: {
          type: 'meetings',
          workspaceId: meeting.workspaceId,
          label: 'Open Meetings',
        },
      }
    },
  },

  {
    name: 'end_meeting',
    domain: 'meetings',
    description: 'End an active meeting by meetingId (host or workspace admin only).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'ID of the meeting to end.' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const result = await MeetingService.end(meetingId, ctx.userId)
      return {
        success: true,
        summary: `Ended meeting ${meetingId}.`,
        data: { meetingId, ...result },
        affectedDomains: ['meetings'],
      }
    },
  },

  {
    name: 'invite_meeting_participants',
    domain: 'meetings',
    description:
      'Invite one or more users by email or userId into a meeting and send them instant notifications.',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Target meeting ID.' },
        emails: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of user emails to invite.',
        },
        userIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of user IDs to invite.',
        },
        addToWorkspace: {
          type: 'boolean',
          description:
            'Set true to add invitees who are not yet in the workspace (workspace admins only). Everyone in a meeting must belong to its workspace.',
        },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const emails = Array.isArray(args.emails) ? args.emails.map(String) : undefined
      const userIds = Array.isArray(args.userIds) ? args.userIds.map(String) : undefined
      const res = await MeetingService.inviteParticipants(
        meetingId,
        { emails, userIds, addToWorkspace: args.addToWorkspace === true },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Invited ${res.invitedCount} participant(s) and sent meeting notifications.`,
        data: { meetingId, invitedCount: res.invitedCount },
        affectedDomains: ['meetings', 'notifications'],
      }
    },
  },
]
