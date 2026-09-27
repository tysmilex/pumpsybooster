import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset your password — Engageflow" },
    { name: "description", content: "Securely set a new password for your Engageflow account." },
    { property: "og:title", content: "Reset your password — Engageflow" },
    { property: "og:description", content: "Set a new password for your Engageflow account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const isRecoveryLink = hash.get("type") === "recovery";
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (active && event === "PASSWORD_RECOVERY") { setAllowed(true); setChecking(false); }
    });
    if (isRecoveryLink) {
      supabase.auth.getUser().then(({ data }) => {
        if (active) { setAllowed(!!data.user); setChecking(false); }
      });
    } else {
      const timer = window.setTimeout(() => { if (active) setChecking(false); }, 2500);
      return () => { active = false; window.clearTimeout(timer); listener.subscription.unsubscribe(); };
    }
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function handleReset(event: React.FormEvent) {
    event.preventDefault();
    if (!allowed) return;
    const parsed = z.string().min(8, "Password must be at least 8 characters").max(72).safeParse(password);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    if (password !== confirm) { toast.error("Passwords do not match."); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Your password has been changed.");
      navigate({ to: "/services", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update your password.");
    } finally { setLoading(false); }
  }

  return <div className="min-h-screen bg-background p-6">
    <Link to="/auth" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
    <main className="mx-auto mt-20 max-w-md rounded-lg border border-border bg-card p-6 sm:p-8 shadow-lg">
      <h1 className="text-2xl font-bold">Set a new password</h1>
      {checking ? <p className="mt-4 text-sm text-muted-foreground">Checking your reset link…</p> : !allowed ? <p className="mt-4 text-sm text-muted-foreground">This reset link is invalid or has expired. Request a new link from the sign-in page.</p> :
        <form onSubmit={handleReset} className="mt-6 space-y-4">
          <div><label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border border-input bg-background px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold">Confirm password</label><input id="confirm-password" type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} className="w-full rounded-md border border-input bg-background px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring" /></div>
          <Button type="submit" size="lg" disabled={loading} className="w-full">{loading && <Loader2 className="animate-spin" />} Save new password</Button>
        </form>}
    </main>
  </div>;
}
