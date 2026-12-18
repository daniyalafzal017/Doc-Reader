import type { FC } from 'react'
import { Logo, AuthCard, ThemeToggle } from '@packages/library'
import { UserLoginForm } from '../components/UserLoginForm'
import { useUIStore } from '../../../store/useUIStore'
import { env } from '../../../config/env'
import { ShieldCheck, FileText, Bot, Zap, ExternalLink } from 'lucide-react'

export const UserLoginPage: FC = () => {
  const { theme, toggleTheme } = useUIStore()

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between ambient-gradient-user overflow-hidden p-4 md:p-8">
      {/* Top Header */}
      <header className="flex items-center justify-between w-full max-w-7xl mx-auto z-10">
        <Logo size="md" showSubtitle subtitleText="Intelligent Knowledge & Workspace" />
        <div className="flex items-center gap-3">
          <a
            href={env.adminUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition-all"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Portal (Port 5174)
            <ExternalLink className="h-3 w-3" />
          </a>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-12 max-w-7xl mx-auto w-full py-8">
        <div className="flex-1 max-w-lg text-left hidden lg:block animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 mb-6">
            <Zap className="h-3.5 w-3.5" />
            Port 5173 • Dedicated User App
          </div>

          <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
            Connect your enterprise knowledge to{' '}
            <span className="bg-gradient-to-r from-primary via-indigo-500 to-accent bg-clip-text text-transparent">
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
                <h4 className="text-sm font-semibold text-foreground">Multi-Format Document Parsing</h4>
                <p className="text-xs text-muted-foreground">High-precision OCR and chunking for technical papers, manuals, and reports.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent border border-accent/20">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Folder AI Assistant</h4>
                <p className="text-xs text-muted-foreground">Contextual retrieval powered by fast inference (Groq, Gemini, OpenRouter).</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 flex justify-center w-full max-w-md">
          <AuthCard variant="user">
            <div className="mb-6 text-center">
              <div className="flex justify-center mb-3">
                <Logo size="lg" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Sign in to your account
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Enter your credentials to access your workspace spaces
              </p>
            </div>

            <UserLoginForm />

            <div className="mt-6 text-center text-xs text-muted-foreground">
              <span>Are you a platform administrator? </span>
              <a
                href={env.adminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-500 hover:underline inline-flex items-center gap-1"
              >
                Go to Admin Portal
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </AuthCard>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground py-4 border-t border-border/40 gap-2">
        <p>© 2026 Intelli Docs Platform (User App • Port 5173). All rights reserved.</p>
        <div className="flex items-center gap-4">
          <a href="#privacy" className="hover:text-foreground transition-colors">Privacy Policy</a>
          <a href="#terms" className="hover:text-foreground transition-colors">Terms of Service</a>
        </div>
      </footer>
    </div>
  )
}
