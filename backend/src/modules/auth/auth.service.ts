import {
  checkAuthHealth,
  neonAuthGetSession,
  neonAuthSignIn,
  neonAuthSignOut,
  neonAuthSignUp,
} from '../../config/auth.js'
import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { UserModel, toUserDto } from '../users/user.model.js'
import { WorkspaceService } from '../workspaces/workspace.service.js'
import type { AuthSessionResult, LoginInput, RegisterInput } from './auth.types.js'

export const AuthService = {
  async getStatus() {
    return checkAuthHealth()
  },

  async register(input: RegisterInput): Promise<{
    result: AuthSessionResult
    setCookieHeaders: string[]
  }> {
    const authRes = await neonAuthSignUp({
      name: input.name,
      email: input.email,
      password: input.password,
    })

    if (!authRes.ok || !authRes.data.user) {
      throw new HttpError(
        authRes.status || 400,
        authRes.data.message || 'Neon Auth registration failed',
        authRes.data
      )
    }

    const neonUser = authRes.data.user
    const profile = await UserModel.upsertFromNeonAuth({
      neonAuthUserId: neonUser.id,
      name: neonUser.name || input.name,
      email: neonUser.email,
      role: 'user',
      avatar: neonUser.image,
    })

    await cache.delByPrefix('users:')

    // Provision a starter personal workspace + 'Only Me' folder for the new user
    const existingWorkspaces = await WorkspaceService.listWorkspaces(profile.id)
    const defaultWorkspace =
      existingWorkspaces.data[0] ||
      (await WorkspaceService.createWorkspace(
        {
          name: `${profile.name.split(' ')[0]}'s Workspace`,
          description: 'Personal workspace created on signup',
          plan: 'Pro Tenant',
        },
        profile.id
      ))

    return {
      setCookieHeaders: authRes.setCookieHeaders,
      result: {
        token: authRes.data.token || null,
        user: toUserDto(profile),
        portal: 'user',
        message: `Registered and authenticated as ${profile.name}.`,
        defaultWorkspace,
      },
    }
  },

  async login(
    input: LoginInput,
    requireAdminRole = false
  ): Promise<{
    result: AuthSessionResult
    setCookieHeaders: string[]
  }> {
    const authRes = await neonAuthSignIn({
      email: input.email,
      password: input.password,
    })

    if (!authRes.ok || !authRes.data.user) {
      throw new HttpError(
        authRes.status || 401,
        authRes.data.message || 'Invalid email or password',
        authRes.data
      )
    }

    const neonUser = authRes.data.user
    let profile = await UserModel.findByNeonAuthOrEmail(neonUser.id, neonUser.email)

    if (!profile) {
      profile = await UserModel.upsertFromNeonAuth({
        neonAuthUserId: neonUser.id,
        name: neonUser.name || input.email,
        email: neonUser.email,
        role: 'user',
        avatar: neonUser.image,
      })
      await cache.delByPrefix('users:')
    }

    if (
      requireAdminRole &&
      profile.role !== 'admin' &&
      profile.role !== 'superadmin'
    ) {
      throw new HttpError(
        403,
        'Administrator privileges required to access the Admin Control Center.'
      )
    }

    return {
      setCookieHeaders: authRes.setCookieHeaders,
      result: {
        token: authRes.data.token || null,
        user: toUserDto(profile),
        portal: requireAdminRole ? 'admin' : 'user',
        message: `Authenticated as ${profile.name}.`,
      },
    }
  },

  async getSessionUser(params: {
    attachedUser?: Express.Request['user']
    cookie?: string
    authorization?: string
  }) {
    if (params.attachedUser) {
      return { user: params.attachedUser }
    }

    const sessionRes = await neonAuthGetSession({
      cookie: params.cookie,
      authorization: params.authorization,
    })

    if (!sessionRes.ok || !sessionRes.data?.user) {
      throw new HttpError(401, 'Not authenticated')
    }

    return {
      user: sessionRes.data.user,
      session: sessionRes.data.session,
    }
  },

  async logout(cookie?: string) {
    const out = await neonAuthSignOut(cookie)
    return { setCookieHeaders: out.setCookieHeaders, success: true }
  },
}
