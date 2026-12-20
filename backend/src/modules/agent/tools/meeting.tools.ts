import { MeetingRecordingService } from '../../meetings/meeting.recording.service.js'
import { MeetingService } from '../../meetings/meeting.service.js'
import {
  asBoolean,
  asString,
  asStringArray,
  normalizeResourceId,
  resolveUserTarget,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service covering ALL Meeting operations:
 * list, inspect, create, end, invite, list/mute/remove participants,
 * list recordings, translate/regenerate AI summary, and delete recordings.
 */
export const meetingTools: AgentToolHandler[] = [
  {
    name: 'list_meetings',
    domain: 'meetings',
    description:
      'List meetings in a workspace (defaults to the current workspace), including live status, recordings count, and AI summary preview.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (optional, defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
        search: { type: 'string', description: 'Optional meeting title search filter.' },
        limit: { type: 'number', description: 'Max meetings to return (default 20).' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20))
      const res = await MeetingService.list(
        wsRef.id,
        { page: 1, limit, offset: 0, search: asString(args.search) },
        ctx.userId
      )
      const meetings = res.data.map((m) => ({
        id: m.id,
        title: m.title,
        isLive: m.isLive,
        participantsCount: m.participantsCount,
        recordingsCount: m.recordingsCount || 0,
        summaryStatus: m.summaryStatus,
        detectedLanguage: m.detectedLanguage,
        executiveSummary: m.summaryData?.executiveSummary || null,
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
    name: 'get_meeting_details',
    domain: 'meetings',
    description:
      'Get full details of a meeting including host, status, recordings, and AI summaries.',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const m = await MeetingService.getById(meetingId, ctx.userId)
      return {
        success: true,
        summary: `Loaded meeting "${m.title}" (${m.isLive ? 'Live' : 'Ended'}, ${m.recordings?.length || 0} recording(s)).`,
        data: {
          id: m.id,
          title: m.title,
          isLive: m.isLive,
          host: m.host?.name,
          participantsCount: m.participantsCount,
          summaryStatus: m.summaryStatus,
          recordings: (m.recordings || []).map((r) => ({
            id: r.id,
            status: r.status,
            durationSeconds: r.durationSeconds,
            detectedLanguage: r.detectedLanguage,
            outputLanguage: r.summaryData?.outputLanguage,
            executiveSummary: r.summaryData?.executiveSummary,
            actionItemsCount: r.summaryData?.actionItems?.length || 0,
            createdAt: r.createdAt,
          })),
        },
      }
    },
  },

  {
    name: 'create_meeting',
    domain: 'meetings',
    description:
      'Start/create a new live meeting in a workspace, optionally inviting users by email (set addToWorkspace=true to also add external users to the workspace first).',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Title of the meeting (e.g. "Sprint Kickoff").' },
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
        invitedEmails: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional emails of users to invite.',
        },
        addToWorkspace: {
          type: 'boolean',
          description: 'Set true to add external invitees to the workspace first.',
        },
      },
      required: ['title'],
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const title = asString(args.title) || 'Live Workspace Huddle'
      const invitedEmails = asStringArray(args.invitedEmails)
      const meeting = await MeetingService.create(
        {
          workspaceId: wsRef.id,
          title,
          invitedEmails: invitedEmails.length > 0 ? invitedEmails : undefined,
          addToWorkspace: asBoolean(args.addToWorkspace),
        },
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
        affectedDomains: ['meetings', 'notifications', 'workspaces'],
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
    name: 'list_meeting_participants',
    domain: 'meetings',
    description: 'List all invited and currently online participants in a meeting.',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Target meeting ID.' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const res = await MeetingService.listParticipants(meetingId, ctx.userId)
      return {
        success: true,
        summary: `Found ${res.participants.length} participant(s) (${res.onlineCount} online).`,
        data: res,
      }
    },
  },

  {
    name: 'invite_meeting_participants',
    domain: 'meetings',
    description:
      'Invite one or more users by email or userId into a meeting and send them instant notifications. Set addToWorkspace=true to add external users to the workspace first.',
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
            'Set true to add invitees who are not yet in the workspace (workspace admins only).',
        },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const emails = asStringArray(args.emails)
      const userIds = asStringArray(args.userIds)
      const res = await MeetingService.inviteParticipants(
        meetingId,
        {
          emails: emails.length > 0 ? emails : undefined,
          userIds: userIds.length > 0 ? userIds : undefined,
          addToWorkspace: asBoolean(args.addToWorkspace) === true,
        },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Invited ${res.invitedCount} participant(s) and sent meeting notifications.`,
        data: { meetingId, invitedCount: res.invitedCount },
        affectedDomains: ['meetings', 'notifications', 'workspaces'],
      }
    },
  },

  {
    name: 'mute_meeting_participant',
    domain: 'meetings',
    description: 'Mute a participant in a live meeting (host or workspace admin only).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
        userId: { type: 'string', description: 'Participant user ID.' },
        email: { type: 'string', description: 'Participant email (if userId not known).' },
        userName: { type: 'string', description: 'Participant name (if userId/email not known).' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const target = await resolveUserTarget(args)
      if (!target.userId) {
        throw new Error('Could not resolve target participant userId.')
      }
      const res = await MeetingService.muteParticipant(
        meetingId,
        target.userId,
        true,
        ctx.userId
      )
      return {
        success: true,
        summary: `Muted participant (${res.mutedTracks} audio track(s) muted).`,
        data: { meetingId, userId: target.userId, ...res },
        affectedDomains: ['meetings'],
      }
    },
  },

  {
    name: 'remove_meeting_participant',
    domain: 'meetings',
    description:
      'Remove a participant from a live meeting and block them from rejoining for 5 minutes (meeting creator only).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
        userId: { type: 'string', description: 'Participant user ID.' },
        email: { type: 'string', description: 'Participant email.' },
        userName: { type: 'string', description: 'Participant name.' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const target = await resolveUserTarget(args)
      if (!target.userId) {
        throw new Error('Could not resolve target participant userId.')
      }
      const res = await MeetingService.removeParticipant(
        meetingId,
        target.userId,
        ctx.userId
      )
      return {
        success: true,
        summary: `Removed ${target.displayName || target.email || target.userId} from the meeting (5-minute rejoin block active).`,
        data: { meetingId, userId: target.userId, ...res },
        affectedDomains: ['meetings'],
      }
    },
  },

  {
    name: 'list_meeting_recordings',
    domain: 'meetings',
    description:
      'List all saved audio recordings and AI summaries for a meeting (attendees only).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      const recordings = await MeetingRecordingService.list(meetingId, ctx.userId)
      return {
        success: true,
        summary: `Found ${recordings.length} recording${recordings.length === 1 ? '' : 's'}.`,
        data: {
          meetingId,
          recordings: recordings.map((r) => ({
            id: r.id,
            status: r.status,
            recordedBy: r.recordedByName,
            durationSeconds: r.durationSeconds,
            detectedLanguage: r.detectedLanguage,
            outputLanguage: r.summaryData?.outputLanguage,
            executiveSummary: r.summaryData?.executiveSummary,
            keyTopics: r.summaryData?.keyTopics,
            decisions: r.summaryData?.decisions,
            actionItems: r.summaryData?.actionItems,
            createdAt: r.createdAt,
          })),
        },
      }
    },
  },

  {
    name: 'translate_meeting_summary',
    domain: 'meetings',
    description:
      'Regenerate or translate a meeting recording AI summary into a target language (e.g. English, Arabic, Urdu, Hindi, German, French, Chinese).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
        recordingId: {
          type: 'string',
          description: 'Recording ID (optional — defaults to the latest recording in the meeting).',
        },
        outputLanguage: {
          type: 'string',
          description: 'Target language for the AI summary (e.g. "Arabic", "Urdu", "German", "English").',
        },
      },
      required: ['meetingId', 'outputLanguage'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      let recordingId = normalizeResourceId(args.recordingId)
      if (!recordingId) {
        const list = await MeetingRecordingService.list(meetingId, ctx.userId)
        recordingId = list[0]?.id
      }
      if (!recordingId) {
        throw new Error('No recordings found for this meeting.')
      }
      const outputLanguage = asString(args.outputLanguage) || 'English'
      const updated = await MeetingRecordingService.regenerateSummary(
        meetingId,
        recordingId,
        { outputLanguage },
        ctx.userId
      )
      return {
        success: true,
        summary: `Translated meeting summary into ${outputLanguage}.`,
        data: {
          meetingId,
          recordingId: updated.id,
          outputLanguage: updated.summaryData?.outputLanguage,
          executiveSummary: updated.summaryData?.executiveSummary,
        },
        affectedDomains: ['meetings'],
      }
    },
  },

  {
    name: 'delete_meeting_recording',
    domain: 'meetings',
    description:
      'Permanently delete a meeting recording and its AI summary (attendees only).',
    parameters: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'Meeting ID.' },
        recordingId: {
          type: 'string',
          description: 'Recording ID to delete (if omitted, deletes the latest recording in that meeting).',
        },
      },
      required: ['meetingId'],
    },
    async execute(args, ctx) {
      const meetingId = normalizeResourceId(args.meetingId)
      if (!meetingId) throw new Error('meetingId is required.')
      let recordingId = normalizeResourceId(args.recordingId)
      if (!recordingId) {
        const list = await MeetingRecordingService.list(meetingId, ctx.userId)
        recordingId = list[0]?.id
      }
      if (!recordingId) {
        throw new Error('No recordings found to delete for this meeting.')
      }
      const res = await MeetingRecordingService.deleteRecording(
        meetingId,
        recordingId,
        ctx.userId
      )
      return {
        success: true,
        summary: `Deleted meeting recording ${recordingId} and its AI summary.`,
        data: { meetingId, ...res },
        affectedDomains: ['meetings'],
      }
    },
  },
]
