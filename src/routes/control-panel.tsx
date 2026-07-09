import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { ensureSeedAdmin } from "@/lib/admin/admin.functions";
import { Loader2, Lock } from "lucide-react";

export const Route = createFileRoute("/control-panel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Control Panel" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: ControlPanelLogin,
});

function ControlPanelLogin() {
  const navigate = useNavigate();
  const seed = useServerFn(ensureSeedAdmin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Seed the initial admin on first-ever visit; silent no-op after that
    seed({}).catch(() => {});
    // If already signed in as admin, jump straight in
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
      if (role) navigate({ to: "/_admin" as any, replace: true });
    })();
  }, [navigate, seed]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { data, error: signErr } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signErr || !data.user) {
      setLoading(false);
      setError("Invalid credentials");
      return;
    }
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!role) {
      await supabase.auth.signOut();
      setLoading(false);
      setError("Invalid credentials");
      return;
    }
    navigate({ to: "/_admin" as any, replace: true });
  }

  return (
    <div className="min-h-screen grid place-items-center bg-slate-950 p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-800"><Lock className="h-5 w-5 text-slate-400" /></div>
          <div>
            <h1 className="text-slate-100 font-semibold">Restricted</h1>
            <p className="text-xs text-slate-500">Authorized personnel only</p>
          </div>
        </div>
        <label className="block text-xs text-slate-400 mb-1">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-md px-3 py-2 mb-3 focus:outline-none focus:border-slate-600"
          autoComplete="username"
          required
        />
        <label className="block text-xs text-slate-400 mb-1">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-md px-3 py-2 mb-4 focus:outline-none focus:border-slate-600"
          autoComplete="current-password"
          required
        />
        {error && <div className="text-xs text-red-400 mb-3">{error}</div>}
        <button type="submit" disabled={loading} className="w-full bg-slate-100 text-slate-900 font-medium py-2 rounded-md hover:bg-white transition disabled:opacity-50 flex items-center justify-center gap-2">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
      </form>
    </div>
  );
}
