import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ThemeButton, ThemeInput, Switch } from '@packages/library'
import { Mail, Lock, Sparkles, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { workspaceService } from '../../workspace/services/workspaceService'
import { queryKeys } from '../../../config/queryKeys'
import { appRoutes } from '../../../utils/routes'
import type { Workspace } from '../../../types/models'

interface LoginFormProps {
  loginAsAdmin: boolean
  onToggleAdmin: (value: boolean) => void
  onSuccess?: () => void
}

export const LoginForm: React.FC<LoginFormProps> = ({
  loginAsAdmin,
  onToggleAdmin,
  onSuccess,
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { login, register, isLoading } = useAuth()

  const handleToggleAdmin = (checked: boolean) => {
    setFormError(null)
    if (checked) {
      setAuthMode('signin')
    }
    onToggleAdmin(checked)
  }

  const navigateToUserWorkspace = async (
    userId: string,
    defaultWorkspace?: Workspace
  ) => {
    if (defaultWorkspace) {
      queryClient.setQueryData(
        queryKeys.workspaces.detail(defaultWorkspace.id, userId),
        defaultWorkspace
      )
      if (defaultWorkspace.defaultFolderRef || defaultWorkspace.defaultFolderId) {
        navigate(
          appRoutes.folder(
            defaultWorkspace,
            defaultWorkspace.defaultFolderRef || defaultWorkspace.defaultFolderId || ''
          ),
          { replace: true }
        )
        return
      }
      navigate(appRoutes.workspaceOverview(defaultWorkspace), { replace: true })
      return
    }

    const res = await workspaceService.getWorkspaces({ page: 1, limit: 20 })
    queryClient.setQueryData(
      queryKeys.workspaces.list(userId, { page: 1, limit: 20 }),
      res
    )
    const targetWs = res.data[0]
    if (!targetWs) {
      navigate('/manage-workspaces', { replace: true })
      return
    }
    if (targetWs.defaultFolderRef || targetWs.defaultFolderId) {
      navigate(
        appRoutes.folder(
          targetWs,
          targetWs.defaultFolderRef || targetWs.defaultFolderId || ''
        ),
        { replace: true }
      )
    } else {
      navigate(appRoutes.workspaceOverview(targetWs), { replace: true })
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setFormError('Please enter your email address.')
      return
    }

    if (!loginAsAdmin && authMode === 'signup') {
      if (!name.trim()) {
        setFormError('Please enter your full name.')
        return
      }
      if (password.length < 8) {
        setFormError('Password must be at least 8 characters.')
        return
      }

      try {
        const response = await register({
          name: name.trim(),
          email: trimmedEmail,
          password,
        })
        if (onSuccess) onSuccess()
        await navigateToUserWorkspace(response.user.id, response.defaultWorkspace)
      } catch (err: unknown) {
        setFormError(err instanceof Error ? err.message : 'Sign up failed.')
      }
      return
    }

    if (!password) {
      setFormError('Please enter your password.')
      return
    }

    try {
      const response = await login({
        email: trimmedEmail,
        password,
        rememberMe,
        loginAsAdmin,
      })
      if (onSuccess) onSuccess()

      if (response.portal === 'admin') {
        navigate('/admin', { replace: true })
        return
      }

      await navigateToUserWorkspace(response.user.id)
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Login failed. Please check your credentials.'
      )
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive animate-fade-in">
          {formError}
        </div>
      )}

      {/* Login as Admin Toggle */}
      <div
        onClick={() => handleToggleAdmin(!loginAsAdmin)}
        className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all cursor-pointer select-none ${
          loginAsAdmin
            ? 'border-primary/50 bg-primary/10 ring-1 ring-primary/30'
            : 'border-border bg-muted/40 hover:bg-muted/70'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              loginAsAdmin
                ? 'border-primary/40 bg-primary/20 text-primary'
                : 'border-border bg-card text-muted-foreground'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground">Login as Admin</div>
            <div className="text-[11px] text-muted-foreground truncate">
              {loginAsAdmin
                ? 'Sign in to the Admin Control Center'
                : 'Switch to administrator console access'}
            </div>
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
          <Switch
            checked={loginAsAdmin}
            onCheckedChange={handleToggleAdmin}
            aria-label="Login as Admin"
          />
        </div>
      </div>

      {/* Sign In / Sign Up Mode Switcher (User Mode) */}
      {!loginAsAdmin && (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode('signin')
              setFormError(null)
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
              authMode === 'signin'
                ? 'bg-card text-foreground shadow-sm border border-border/60'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('signup')
              setFormError(null)
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
              authMode === 'signup'
                ? 'bg-card text-foreground shadow-sm border border-border/60'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Sign Up
          </button>
        </div>
      )}

      {/* Full Name Input (Sign Up Mode) */}
      {!loginAsAdmin && authMode === 'signup' && (
        <ThemeInput
          label="Full Name"
          type="text"
          placeholder="Enter your full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<User className="h-4 w-4" />}
          autoComplete="name"
          required
        />
      )}

      {/* Email Input */}
      <ThemeInput
        label={loginAsAdmin ? 'Admin Account Email' : 'Email Address'}
        type="email"
        placeholder="name@company.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        leftIcon={
          loginAsAdmin ? (
            <ShieldCheck className="h-4 w-4" />
          ) : (
            <Mail className="h-4 w-4" />
          )
        }
        autoComplete="email"
        required
      />

      {/* Password Input */}
      <ThemeInput
        label="Password"
        type="password"
        placeholder={
          authMode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'
        }
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        leftIcon={<Lock className="h-4 w-4" />}
        autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
        required
      />

      <div className="flex items-center justify-between gap-2 text-xs pt-1 text-muted-foreground">
        <label className="flex items-center gap-2 cursor-pointer hover:text-foreground">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border accent-primary focus:ring-primary"
          />
          <span>Remember session</span>
        </label>
        <span className="text-[11px] text-muted-foreground">
          Powered by Neon Auth
        </span>
      </div>

      <div className="pt-2">
        <ThemeButton
          type="submit"
          variant={loginAsAdmin ? 'admin' : 'primary'}
          size="lg"
          className="w-full font-semibold"
          isLoading={isLoading}
          loadingText={
            loginAsAdmin
              ? 'Entering Admin Console...'
              : authMode === 'signup'
                ? 'Creating Account...'
                : 'Authenticating...'
          }
          leftIcon={loginAsAdmin ? <ShieldCheck className="h-4 w-4" /> : undefined}
          rightIcon={!loginAsAdmin ? <Sparkles className="h-4 w-4" /> : undefined}
        >
          {loginAsAdmin
            ? 'Login as Admin'
            : authMode === 'signup'
              ? 'Create Account & Enter Workspace'
              : 'Sign In & Enter Workspace'}
        </ThemeButton>
      </div>
    </form>
  )
}
