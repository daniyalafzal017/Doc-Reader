import { useState, type FC } from 'react'
import { useLocation } from 'react-router-dom'
import { Logo, AuthCard, ThemeToggle } from '@packages/library'
import { LoginForm } from '../components/LoginForm'
import { useUIStore } from '../../../store/useUIStore'
import {
  FileText,
  Bot,
  Zap,
  ShieldAlert,
  Cpu,
  BarChart3,
  Layers,
} from 'lucide-react'

export const LoginPage: FC = () => {
  const { theme, toggleTheme } = useUIStore()
  const location = useLocation()
  const initialAdminMode = Boolean(
    (location.state as { defaultAdmin?: boolean } | null)?.defaultAdmin
  )
  const [loginAsAdmin, setLoginAsAdmin] = useState(initialAdminMode)

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between overflow-hidden p-4 md:p-8 ${
        loginAsAdmin ? 'ambient-gradient-admin' : 'ambient-gradient-user'
      }`}
    >
      {/* Top Header */}
      <header className="flex items-center justify-between w-full max-w-7xl mx-auto z-10">
        <Logo
          size="md"
          badge={loginAsAdmin ? 'ADMIN' : undefined}
          badgeVariant="admin"
          showSubtitle
          subtitleText={
            loginAsAdmin
              ? 'Security & Cloud Model Operations'
              : 'Intelligent Knowledge & Workspace'
          }
        />
        <div className="flex items-center gap-3">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-12 max-w-7xl mx-auto w-full py-8">
        {loginAsAdmin ? (
          <div className="flex-1 max-w-lg text-left hidden lg:block animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 mb-6">
              <ShieldAlert className="h-3.5 w-3.5" />
              Platform Administration Console
            </div>

            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
              Centralized orchestration for{' '}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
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
                  <h4 className="text-sm font-semibold text-foreground">
                    Multi-Provider LLM Gateway
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Failover between Groq LLaMA, Google Gemini 2.0, and OpenRouter free tiers.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl border border-primary/20 bg-primary/5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Real-Time Token Telemetry
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Live tracking of prompt/completion tokens and latency benchmarks.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl border border-primary/20 bg-primary/5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Pricing & Tenant Quotas
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Manage storage capacity, allowed file formats, and model access limits.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 max-w-lg text-left hidden lg:block animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 mb-6">
              <Zap className="h-3.5 w-3.5" />
              Unified Knowledge & Workspace Platform
            </div>

            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
              Connect your enterprise knowledge to{' '}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                instant intelligence
              </span>
            </h1>

            <p className="mt-4 text-base text-muted-foreground leading-relaxed">
              Multi-tenant Spaces, Folders, File uploads (DOCX, PDF, TXT), and Folder AI Assistant chat.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Multi-Format Document Parsing
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    High-precision OCR and chunking for technical papers, manuals, and reports.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent border border-accent/20">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Folder AI Assistant
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Contextual retrieval powered by fast inference (Groq, Gemini, OpenRouter).
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 flex justify-center w-full max-w-md">
          <AuthCard variant={loginAsAdmin ? 'admin' : 'user'}>
            <div className="mb-6 text-center">
              <div className="flex justify-center mb-3">
                <Logo
                  size="lg"
                  badge={loginAsAdmin ? 'ADMIN' : undefined}
                  badgeVariant="admin"
                />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {loginAsAdmin ? 'Admin Authentication' : 'Sign in to your account'}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {loginAsAdmin
                  ? 'Enter your administrative credentials to access the Control Center'
                  : 'Enter your credentials to access your workspace spaces, or toggle Admin mode below'}
              </p>
            </div>

            <LoginForm loginAsAdmin={loginAsAdmin} onToggleAdmin={setLoginAsAdmin} />
          </AuthCard>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground py-4 border-t border-border/40 gap-2">
        <p>© 2026 Intelli Docs Platform. All rights reserved.</p>
        <div className="flex items-center gap-4">
          {loginAsAdmin ? (
            <span className="inline-flex items-center gap-1.5 text-primary">
              <span className="h-2 w-2 rounded-full bg-primary animate-ping" />
              Audit Logging Active
            </span>
          ) : (
            <>
              <a href="#privacy" className="hover:text-foreground transition-colors">
                Privacy Policy
              </a>
              <a href="#terms" className="hover:text-foreground transition-colors">
                Terms of Service
              </a>
            </>
          )}
        </div>
      </footer>
    </div>
  )
}
