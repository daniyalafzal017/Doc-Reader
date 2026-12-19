import {
  AccessToken,
  RoomServiceClient,
  WebhookReceiver,
  type ParticipantInfo,
  type WebhookEvent,
} from 'livekit-server-sdk'
import { env } from './environment.js'

function toHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (trimmed.startsWith('wss://')) return `https://${trimmed.slice(6)}`
  if (trimmed.startsWith('ws://')) return `http://${trimmed.slice(5)}`
  return trimmed
}

function toWsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (trimmed.startsWith('https://')) return `wss://${trimmed.slice(8)}`
  if (trimmed.startsWith('http://')) return `ws://${trimmed.slice(7)}`
  return trimmed
}

export function isLiveKitConfigured(): boolean {
  return Boolean(env.livekitUrl && env.livekitApiKey && env.livekitApiSecret)
}

export function getLiveKitPublicWsUrl(): string {
  return toWsUrl(env.livekitPublicUrl || env.livekitUrl)
}

export function getLiveKitRoomService(): RoomServiceClient | null {
  if (!isLiveKitConfigured()) return null
  return new RoomServiceClient(
    toHttpUrl(env.livekitUrl),
    env.livekitApiKey,
    env.livekitApiSecret
  )
}

export function getLiveKitWebhookReceiver(): WebhookReceiver | null {
  if (!env.livekitApiKey || !env.livekitApiSecret) return null
  return new WebhookReceiver(env.livekitApiKey, env.livekitApiSecret)
}

export async function createLiveKitJoinToken(params: {
  roomName: string
  identity: string
  name: string
  avatar?: string
  isHost: boolean
  canPublish?: boolean
  ttlSeconds?: number
}): Promise<{
  token: string
  serverUrl: string
  roomName: string
  identity: string
}> {
  if (!isLiveKitConfigured()) {
    throw new Error(
      'LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in your environment.'
    )
  }

  const at = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity: params.identity,
    name: params.name,
    ttl: params.ttlSeconds ?? 60 * 60 * 4, // 4 hours
    metadata: JSON.stringify({
      avatar: params.avatar || '',
      isHost: params.isHost,
    }),
  })

  at.addGrant({
    room: params.roomName,
    roomJoin: true,
    canPublish: params.canPublish ?? true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: params.isHost,
    roomRecord: params.isHost,
  })

  const token = await at.toJwt()
  return {
    token,
    serverUrl: getLiveKitPublicWsUrl(),
    roomName: params.roomName,
    identity: params.identity,
  }
}

export const LiveKitAdmin = {
  async ensureRoom(roomName: string, metadata?: Record<string, unknown>): Promise<boolean> {
    const svc = getLiveKitRoomService()
    if (!svc) return false
    try {
      await svc.createRoom({
        name: roomName,
        emptyTimeout: 60 * 15, // auto-close after 15 mins empty
        maxParticipants: 100,
        metadata: metadata ? JSON.stringify(metadata) : undefined,
      })
      return true
    } catch (err) {
      console.warn(
        `[LiveKit] ensureRoom("${roomName}") skipped:`,
        err instanceof Error ? err.message : err
      )
      return false
    }
  },

  async deleteRoom(roomName: string): Promise<boolean> {
    const svc = getLiveKitRoomService()
    if (!svc) return false
    try {
      await svc.deleteRoom(roomName)
      return true
    } catch {
      return false
    }
  },

  async listParticipants(roomName: string): Promise<ParticipantInfo[]> {
    const svc = getLiveKitRoomService()
    if (!svc) return []
    try {
      return await svc.listParticipants(roomName)
    } catch {
      return []
    }
  },

  async muteParticipantTrack(
    roomName: string,
    identity: string,
    trackSid: string,
    muted: boolean
  ): Promise<void> {
    const svc = getLiveKitRoomService()
    if (!svc) {
      throw new Error('LiveKit server is not configured.')
    }
    await svc.mutePublishedTrack(roomName, identity, trackSid, muted)
  },

  async muteAllAudioTracks(
    roomName: string,
    identity: string,
    muted = true
  ): Promise<number> {
    const svc = getLiveKitRoomService()
    if (!svc) {
      throw new Error('LiveKit server is not configured.')
    }
    const participant = await svc.getParticipant(roomName, identity)
    const audioTracks = (participant.tracks || []).filter(
      (t) => t.type === 0 // TrackType.AUDIO === 0
    )
    let count = 0
    for (const track of audioTracks) {
      if (track.sid) {
        await svc.mutePublishedTrack(roomName, identity, track.sid, muted)
        count++
      }
    }
    return count
  },

  async removeParticipant(roomName: string, identity: string): Promise<void> {
    const svc = getLiveKitRoomService()
    if (!svc) {
      throw new Error('LiveKit server is not configured.')
    }
    await svc.removeParticipant(roomName, identity)
  },

  async verifyWebhook(
    rawBody: string,
    authHeader?: string
  ): Promise<WebhookEvent> {
    const receiver = getLiveKitWebhookReceiver()
    if (!receiver) {
      throw new Error('LiveKit webhook credentials are not configured.')
    }
    return receiver.receive(rawBody, authHeader)
  },
}
