import { z } from 'zod'

export const createMeetingBodySchema = z.object({
  workspaceId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  invitedUserIds: z.array(z.string().min(1)).max(50).optional(),
  invitedEmails: z.array(z.string().email()).max(50).optional(),
  addToWorkspace: z.boolean().optional(),
})

export const inviteParticipantsBodySchema = z
  .object({
    userIds: z.array(z.string().min(1)).max(50).optional(),
    emails: z.array(z.string().email()).max(50).optional(),
    addToWorkspace: z.boolean().optional(),
  })
  .refine(
    (data) =>
      (data.userIds && data.userIds.length > 0) ||
      (data.emails && data.emails.length > 0),
    { message: 'Provide at least one userId or email to invite.' }
  )

export const muteParticipantBodySchema = z.object({
  muted: z.boolean().optional(),
})

export const generateSummaryBodySchema = z.object({
  outputLanguage: z.string().trim().max(60).optional(),
  configId: z.string().nullable().optional(),
})
