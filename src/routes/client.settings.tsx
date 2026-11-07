import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft, BadgeCheck, Bell, Globe2, KeyRound, LoaderCircle, LogOut,
  Monitor, Moon, Settings, ShieldAlert, ShieldCheck, Sun, User,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useNavigate } from "@tanstack/react-router";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { LanguageSelect } from "@/components/taskora/language-select";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { passwordIsStrong, passwordPolicyRules } from "@/lib/password-policy";

export const Route = createFileRoute("/client/settings")({
  head: () => ({
    meta: [
      { title: "Definições — Taskora" },
      { name: "description", content: "Preferências da tua conta de empresa: aparência, idioma e sessão." },
      { property: "og:title", content: "Definições — Taskora" },
      { property: "og:description", content: "Preferências da tua conta de empresa: aparência, idioma e sessão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClientSettingsPage,
});

const statusLabels: Record<string, string> = {
  not_started: "Incompleto", incomplete: "Incompleto", pending: "Pendente de verificação",
  verified: "Verificado", rejected: "Rejeitado", corrections_required: "Correções necessárias",
  suspended: "Suspenso",
};

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
];

function ClientSettingsPage() {
  const { profile } = Route.useRouteContext();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { preference, setPreference } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const [lastSignInAt, setLastSignInAt] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [endingOtherSessions, setEndingOtherSessions] = useState(false);
  const [confirmEndSessions, setConfirmEndSessions] = useState(false);

  const displayName = profile.business_name?.trim() || profile.full_name?.trim() || "Cliente";
  const verificationStatus = profile.verification_status ?? "incomplete";

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setLastSignInAt(data.user?.last_sign_in_at ?? null);
    });
    return () => { active = false; };
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    navigate({ to: "/login", replace: true });
  };

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentPassword) {
      toast.error("Introduz a palavra-passe atual para confirmar a alteração.");
      return;
    }
    if (!passwordIsStrong(newPassword)) {
      toast.error("A nova palavra-passe não cumpre os requisitos de segurança.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("A confirmação não corresponde à nova palavra-passe.");
      return;
    }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
      current_password: currentPassword,
    });
    setChangingPassword(false);
    if (error) {
      toast.error("Não foi possível alterar a palavra-passe. Confirma a atual e tenta novamente.");
      return;
    }

    const { error: auditError } = await (supabase as any).rpc("log_security_access_event", {
      p_event_type: "password_change",
      p_success: true,
      p_device: navigator.userAgent,
      p_browser: navigator.userAgent,
    });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    if (auditError) toast.warning("Palavra-passe alterada, mas não foi possível registar o evento de segurança.");
    else toast.success("Palavra-passe alterada com sucesso.");
  };

  const handleEndOtherSessions = async () => {
    setEndingOtherSessions(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setEndingOtherSessions(false);
    setConfirmEndSessions(false);
    if (error) {
      toast.error("Não foi possível terminar as outras sessões. Tenta novamente.");
      return;
    }
    const { error: auditError } = await (supabase as any).rpc("log_security_access_event", {
      p_event_type: "authentication_change",
      p_success: true,
      p_device: navigator.userAgent,
      p_browser: navigator.userAgent,
    });
    if (auditError) toast.warning("As outras sessões foram terminadas, mas não foi possível registar o evento.");
    else toast.success("As outras sessões foram terminadas. Este dispositivo continua ligado.");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/client" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Voltar ao resumo</Link>
      <header className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Settings className="h-5 w-5" /></span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">TASKORA · PAINEL EMPRESARIAL</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Definições</h1>
          <p className="mt-1 text-sm text-muted-foreground">Preferências da tua conta de empresa.</p>
        </div>
      </header>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Conta</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">Nome comercial</dt><dd className="min-w-0 text-right font-medium break-words">{displayName}</dd></div>
          <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">Email de acesso</dt><dd className="min-w-0 text-right font-medium break-words">{profile.email ?? "—"}</dd></div>
          <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">Tipo de conta</dt><dd className="font-medium">Empresa / cliente</dd></div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-muted-foreground">Estado de verificação</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              {verificationStatus === "verified" ? <BadgeCheck className="h-4 w-4 text-emerald-600" /> : <ShieldAlert className="h-4 w-4 text-amber-600" />}
              {statusLabels[verificationStatus] ?? "Incompleto"}
            </dd>
          </div>
        </dl>
        <Link to="/client/profile" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"><User className="h-4 w-4" /> Editar perfil empresarial</Link>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Aparência</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolhe o tema da interface.</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {themeOptions.map((option) => {
            const Icon = option.icon;
            const active = preference === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPreference(option.value)}
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-medium transition-colors",
                  active ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                <Icon className="h-4 w-4" />
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Idioma</h2>
        <p className="mt-1 text-sm text-muted-foreground">O idioma fica guardado na tua conta.</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"><Globe2 className="h-4 w-4 text-muted-foreground" /><LanguageSelect variant="full" /></div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Notificações</h2>
        <div className="mt-3 flex items-start gap-3 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">
          <Bell className="mt-0.5 h-4 w-4 shrink-0" />
          <p>As preferências de notificações empresariais ficarão disponíveis quando o módulo de notificações da conta de empresa for activado.</p>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Segurança da conta</h2>
            <p className="mt-1 text-sm text-muted-foreground">Altera a palavra-passe ou termina sessões noutros dispositivos.</p>
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-sm">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p><span className="text-muted-foreground">Último acesso registado: </span><span className="font-medium">{lastSignInAt ? new Intl.DateTimeFormat("pt-MZ", { dateStyle: "medium", timeStyle: "short" }).format(new Date(lastSignInAt)) : "Não disponível"}</span></p>
        </div>

        <form className="mt-5 space-y-3" onSubmit={(event) => void handlePasswordChange(event)}>
          <h3 className="text-sm font-semibold">Alterar palavra-passe</h3>
          <label className="block text-sm font-medium" htmlFor="current-password">Palavra-passe atual</label>
          <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
          <label className="block text-sm font-medium" htmlFor="new-password">Nova palavra-passe</label>
          <Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
          <div className="grid gap-1 sm:grid-cols-2" aria-label="Requisitos da nova palavra-passe">
            {passwordPolicyRules(newPassword).map((rule) => (
              <p key={rule.key} className={cn("text-xs", rule.valid ? "text-primary" : "text-muted-foreground")}>{rule.valid ? "✓" : "·"} {rule.label}</p>
            ))}
          </div>
          <label className="block text-sm font-medium" htmlFor="confirm-password">Confirmar nova palavra-passe</label>
          <Input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          <Button type="submit" disabled={changingPassword} className="w-full sm:w-auto">
            {changingPassword ? <><LoaderCircle className="animate-spin" />A atualizar…</> : <><KeyRound />Atualizar palavra-passe</>}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Dispositivos ligados</h3>
          <p className="mt-1 text-sm text-muted-foreground">Termina as sessões noutros dispositivos sem desligar este.</p>
          <Button type="button" variant="outline" disabled={endingOtherSessions} onClick={() => setConfirmEndSessions(true)} className="mt-3">
            {endingOtherSessions ? <><LoaderCircle className="animate-spin" />A terminar…</> : <><ShieldAlert />Terminar outras sessões</>}
          </Button>
        </div>
      </section>

      <AlertDialog open={confirmEndSessions} onOpenChange={setConfirmEndSessions}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terminar outras sessões?</AlertDialogTitle>
            <AlertDialogDescription>Os outros dispositivos terão de iniciar sessão novamente. Este dispositivo permanece ligado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={endingOtherSessions}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={endingOtherSessions} onClick={(event) => { event.preventDefault(); void handleEndOtherSessions(); }}>
              {endingOtherSessions ? "A terminar…" : "Terminar sessões"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Sessão</h2>
        <p className="mt-1 text-sm text-muted-foreground">Termina a sessão neste dispositivo.</p>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-destructive/40 px-4 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "A terminar sessão…" : "Terminar sessão"}
        </button>
      </section>

      <p className="text-xs leading-5 text-muted-foreground">A verificação em dois passos ainda não está disponível para contas empresariais.</p>
    </div>
  );
}
