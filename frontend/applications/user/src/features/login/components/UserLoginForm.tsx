import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ThemeButton, ThemeInput, ThemeAvatar } from "@packages/library";
import { Mail, Lock, Sparkles, UserCheck } from "lucide-react";
import { useUserAuth } from "../hooks/useUserAuth";
import { mockDb, MOCK_USERS } from "../../../../../../data/mockDb";

interface UserLoginFormProps {
  onSuccess?: () => void;
}

export const UserLoginForm: React.FC<UserLoginFormProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const navigate = useNavigate();

  const { login, isLoading } = useUserAuth();

  const handleSelectDemoUser = (userEmail: string, userPass: string) => {
    setEmail(userEmail);
    setPassword(userPass);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim()) {
      setFormError("Please enter your email address.");
      return;
    }
    if (!password) {
      setFormError("Please enter your password.");
      return;
    }

    try {
      const response = await login({
        email: email.trim(),
        password,
        rememberMe,
      });
      if (onSuccess) onSuccess();

      // Redirect to user's first accessible workspace and its Only Me folder
      const userWorkspaces = mockDb.getWorkspacesByUserId(response.user.id);
      const targetWs = userWorkspaces[0] || mockDb.getWorkspaces()[0];
      const onlyMe = mockDb.getOnlyMeFolder(targetWs);
      navigate(`/workspaces/${targetWs.id}/folders/${onlyMe.id}`);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError("Login failed. Please check your credentials.");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive animate-fade-in">
          {formError}
        </div>
      )}

      {/* Email Input */}
      <ThemeInput
        label="Workspace Email"
        type="email"
        placeholder="alex@company.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        leftIcon={<Mail className="h-4 w-4" />}
        autoComplete="email"
        required
      />

      {/* Password Input with show/hide toggle */}
      <ThemeInput
        label="Password"
        type="password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        leftIcon={<Lock className="h-4 w-4" />}
        autoComplete="current-password"
        required
      />

      <div className="flex items-center justify-between text-xs pt-1 text-muted-foreground">
        <label className="flex items-center gap-2 cursor-pointer hover:text-foreground">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border accent-primary focus:ring-primary"
          />
          <span>Remember session</span>
        </label>
        <span className="text-muted-foreground text-[11px]">
          Default:{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">
            Password123!
          </code>
        </span>
      </div>

      <div className="pt-2">
        <ThemeButton
          type="submit"
          variant="primary"
          size="lg"
          className="w-full font-semibold"
          isLoading={isLoading}
          loadingText="Authenticating..."
          rightIcon={<Sparkles className="h-4 w-4" />}
        >
          Sign In & Enter Workspace
        </ThemeButton>
      </div>

      {/* Quick Select Demo Accounts */}
      <div className="pt-3 border-t border-border space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" />
            Select Demo Account:
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {MOCK_USERS.slice(0, 4).map((u) => {
            const isSelected = email.toLowerCase() === u.email.toLowerCase();
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => handleSelectDemoUser(u.email, u.password)}
                className={`flex items-center gap-2 p-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  isSelected
                    ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/40"
                    : "border-border bg-card hover:bg-muted/60 text-foreground"
                }`}
                title={`Login as ${u.name} (${u.role})`}
              >
                <ThemeAvatar
                  src={u.avatar}
                  name={u.name}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[11px]">
                    {u.name}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {u.role}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
};
