import { useState, type FormEvent } from 'react'
import { ThemeButton, ThemeInput } from '@packages/library'
import { ShieldCheck, KeyRound, Lock, CheckCircle2 } from 'lucide-react'
import { useAdminAuth } from '../hooks/useAdminAuth'
import { useAuthStore } from '../../../store/useAuthStore'
import { env } from '../../../config/env'

interface AdminLoginFormProps {
  onSuccess?: () => void
}

export const AdminLoginForm: React.FC<AdminLoginFormProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState('admin@intellidocs.local')
  const [formError, setFormError] = useState<string | null>(null)

  const { login, isLoading } = useAdminAuth()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    try {
      await login({ email: email.trim() || 'admin@intellidocs.local' })
      if (onSuccess) onSuccess()
    } catch (err: unknown) {
      if (err instanceof Error) {
        setFormError(err.message)
      } else {
        setFormError('Admin authorization failed.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive animate-fade-in">
          {formError}
        </div>
      )}

      <ThemeInput
        label="Admin Root Account"
        type="email"
        placeholder="admin@intellidocs.local"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        leftIcon={<ShieldCheck className="h-4 w-4" />}
        autoComplete="email"
        required
      />

      <div className="flex items-center justify-between text-xs pt-1 text-muted-foreground">
        <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
          <ShieldCheck className="h-3.5 w-3.5" />
          Direct Admin Access Enabled
        </span>
        <span className="text-[11px] text-muted-foreground">No password required</span>
      </div>

      <div className="pt-2">
        <ThemeButton
          type="submit"
          variant="primary"
          size="lg"
          className="w-full font-semibold"
          isLoading={isLoading}
          loadingText="Entering Admin Dashboard..."
          leftIcon={<ShieldCheck className="h-4 w-4" />}
        >
          Authorize & Enter Admin Dashboard
        </ThemeButton>
      </div>
    </form>
  )
}
