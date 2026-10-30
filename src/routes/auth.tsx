import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Mail } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in or create an account — Engageflow" },
    { name: "description", content: "Sign in to Engageflow or create an account with Google or a verified email address." },
    { property: "og:title", content: "Sign in or create an account — Engageflow" },
    { property: "og:description", content: "Access Engageflow securely with Google or a verified email address." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email").max(255);
const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });
const signUpSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  displayName: z.string().trim().min(2, "Enter your name").max(60),
});
type View = "signin" | "signup" | "verify" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<View>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active && data.user?.email_confirmed_at) navigate({ to: "/services", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.email_confirmed_at) navigate({ to: "/services", replace: true });
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, [navigate]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = view === "signup"
      ? signUpSchema.safeParse({ email, password, displayName })
      : signInSchema.safeParse({ email, password });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    try {
      if (view === "signup") {
        const name = displayName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email, password: parsed.data.password,
          options: { emailRedirectTo: window.location.origin + "/auth", data: { display_name: name } },
        });
        if (error) throw error;
        if (data.session?.user.email_confirmed_at) {
          navigate({ to: "/services", replace: true });
          return;
        }
        setEmail(parsed.data.email);
        setPassword("");
        setCode("");
        setView("verify");
        toast.success("Check your inbox for your verification message.");
        window.setTimeout(() => codeInput.current?.focus(), 0);
      } else {
        const { error } = await supabase.auth.signInWithPassword(parsed.data);
        if (error) throw error;
        toast.success("Welcome back!");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed.");
    } finally { setLoading(false); }
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) { toast.error("Enter the six-digit code from your email."); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: "signup" });
      if (error) throw error;
      toast.success("Email verified. Welcome to Engageflow!");
      navigate({ to: "/services", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That code is invalid or expired.");
    } finally { setLoading(false); }
  }

  async function handleResend() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup", email: email.trim(), options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (error) throw error;
      toast.success("A new verification message has been sent.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend the verification message.");
    } finally { setLoading(false); }
  }

  async function handleForgot(event: React.FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
      toast.success("If this email has an account, a password reset message is on its way.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the reset message.");
    } finally { setLoading(false); }
  }

  async function handleGoogle() {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/auth", extraParams: { prompt: "select_account" },
      });
      if (result.error) throw result.error;
      if (!result.redirected) {
        const { data } = await supabase.auth.getUser();
        if (data.user) navigate({ to: "/services", replace: true });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Google sign-in was not completed.");
    } finally { setLoading(false); }
  }

  const verifying = view === "verify";
  const forgot = view === "forgot";
  const signingIn = view === "signin";
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="p-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
      </div>
      <div className="flex-1 grid place-items-center px-4 pb-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-primary-foreground font-black text-xl shadow-lg">E</div>
            <h1 className="mt-3 text-2xl font-black">{verifying ? "Verify your email" : forgot ? "Reset your password" : signingIn ? "Welcome back" : "Create your account"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{verifying ? `We sent a verification message to ${email}` : forgot ? "We’ll send a reset link to your email" : signingIn ? "Sign in to your Engageflow account" : "Use Google or verify your email address"}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-6 sm:p-8 shadow-lg">
            {verifying ? (
              <form onSubmit={handleVerify} className="space-y-5">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Mail className="h-6 w-6" /></div>
                <div>
                  <label htmlFor="verification-code" className="text-sm font-semibold mb-1.5 block">Verification code</label>
                  <input ref={codeInput} id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-full rounded-md border border-input bg-background px-4 py-3 text-center text-2xl font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-ring" placeholder="000000" />
                  <p className="mt-2 text-xs text-muted-foreground">If your email contains a confirmation link instead, you can use that to verify your account.</p>
                </div>
                <Button type="submit" size="lg" disabled={loading || code.length !== 6} className="w-full">{loading ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Verify email</Button>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <Button type="button" variant="link" className="h-auto p-0" disabled={loading} onClick={handleResend}>Resend message</Button>
                  <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => setView("signup")}>Change email</Button>
                </div>
              </form>
            ) : forgot ? (
              <form onSubmit={handleForgot} className="space-y-4">
                <label htmlFor="reset-email" className="block text-sm font-semibold">Email</label>
                <input id="reset-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border border-input bg-background px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring" placeholder="you@example.com" />
                <Button type="submit" size="lg" disabled={loading} className="w-full">{loading && <Loader2 className="animate-spin" />} Send reset link</Button>
                <Button type="button" variant="link" className="w-full" onClick={() => setView("signin")}>Back to sign in</Button>
              </form>
            ) : <>
              <Button type="button" variant="outline" size="lg" onClick={handleGoogle} disabled={loading} className="w-full">
                <svg className="h-5 w-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                Continue with Google
              </Button>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="flex-1 h-px bg-border" /> OR <div className="flex-1 h-px bg-border" /></div>
              <form onSubmit={handleSubmit} className="space-y-4">
                {!signingIn && <div><label htmlFor="display-name" className="text-sm font-semibold mb-1.5 block">Full name</label><input id="display-name" type="text" autoComplete="name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-4 py-3 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Your name" /></div>}
                <div><label htmlFor="email" className="text-sm font-semibold mb-1.5 block">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder="you@example.com" /></div>
                <div><label htmlFor="password" className="text-sm font-semibold mb-1.5 block">Password</label><div className="relative"><input id="password" type={showPassword ? "text" : "password"} autoComplete={signingIn ? "current-password" : "new-password"} required minLength={signingIn ? 1 : 8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 pr-12 rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" placeholder={signingIn ? "Your password" : "At least 8 characters"} /><Button type="button" variant="ghost" size="icon" className="absolute right-1.5 top-1.5" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff /> : <Eye />}</Button></div></div>
                {signingIn && <div className="flex items-center justify-between"><Button type="button" variant="link" className="h-auto p-0" onClick={() => setView("forgot")}>Forgot password?</Button><Link to="/support" className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Can't get in? Get help</Link></div>}
                <Button type="submit" size="lg" disabled={loading} className="w-full">{loading && <Loader2 className="animate-spin" />} {signingIn ? "Sign in" : "Create account"}</Button>
              </form>
              <p className="mt-5 text-center text-sm text-muted-foreground">{signingIn ? "New here?" : "Already have an account?"}{" "}<Button type="button" variant="link" className="h-auto p-0 font-bold" onClick={() => setView(signingIn ? "signup" : "signin")}>{signingIn ? "Create an account" : "Sign in"}</Button></p>
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}
