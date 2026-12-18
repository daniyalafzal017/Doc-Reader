import type { FC } from 'react'
import { Logo, AuthCard, ThemeToggle } from '@packages/library'
import { AdminLoginForm } from '../components/AdminLoginForm'
import { useUIStore } from '../../../store/useUIStore'
import { env } from '../../../config/env'
import { ShieldAlert, Cpu, BarChart3, Layers, ExternalLink } from 'lucide-react'

export const AdminLoginPage: FC = () => {
  const { theme, toggleTheme } = useUIStore()

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between ambient-gradient-admin overflow-hidden p-4 md:p-8">
      {/* Top Header */}
      <header className="flex items-center justify-between w-full max-w-7xl mx-auto z-10">
        <Logo
          size="md"
          badge="ADMIN CONSOLE"
          badgeVariant="admin"
          showSubtitle
          subtitleText="Security & Cloud Model Operations"
        />
        <div className="flex items-center gap-3">
          <a
            href={env.userUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-lg transition-all"
          >
            User App (Port 5173)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-12 max-w-7xl mx-auto w-full py-8">
        <div className="flex-1 max-w-lg text-left hidden lg:block animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 mb-6">
            <ShieldAlert className="h-3.5 w-3.5" />
            Port 5174 • Dedicated Admin App
          </div>

          <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
            Centralized orchestration for{' '}
            <span className="bg-gradient-to-r from-primary via-sky-400 to-accent bg-clip-text text-transparent">
              AI Models & Cloud Tiers
            </span>
          </h1>

          <p className="mt-4 text-base text-muted-foreground leading-relaxed">
            Monitor token consumption, configure cloud LLM endpoints (Groq, Gemini, OpenRouter), and manage platform governance.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4">
            <div className="flex items-start gap-3 p-3 rounded-xl border border-primary/20 bg-primary/5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Multi-Provider LLM Gateway</h4>
                <p className="text-xs text-muted-foreground">Failover between Groq LLaMA, Google Gemini 2.0, and OpenRouter free tiers.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl border border-primary/20 bg-primary/5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Real-Time Token Telemetry</h4>
                <p className="text-xs text-muted-foreground">Live tracking of prompt/completion tokens and latency benchmarks.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl border border-primary/20 bg-primary/5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Pricing & Tenant Quotas</h4>
                <p className="text-xs text-muted-foreground">Manage storage capacity, allowed file formats, and model access limits.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 flex justify-center w-full max-w-md">
          <AuthCard variant="admin">
            <div className="mb-6 text-center">
              <div className="flex justify-center mb-3">
                <Logo size="lg" badge="ADMIN" badgeVariant="admin" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Admin Authentication
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Enter your administrative credentials to verify privileged session
              </p>
            </div>

            <AdminLoginForm />

            <div className="mt-6 text-center text-xs text-muted-foreground">
              <span>Standard workspace team member? </span>
              <a
                href={env.userUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                Go to User Workspace
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </AuthCard>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground py-4 border-t border-border/40 gap-2">
        <p>© 2026 Intelli Docs Platform (Admin App • Port 5174). Strictly Confidential.</p>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-primary">
            <span className="h-2 w-2 rounded-full bg-primary animate-ping" />
            Audit Logging Active
          </span>
        </div>
      </footer>
    </div>
  )
}
