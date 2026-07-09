import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAuditLog } from "@/lib/admin/admin.functions";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/control-panel/audit")({
  head: () => ({ meta: [{ title: "Audit Log — Admin" }, { name: "robots", content: "noindex" }] }),
  component: AuditPage,
});

function AuditPage() {
  const fn = useServerFn(listAuditLog);
  const { data, isLoading } = useQuery({ queryKey: ["admin-audit"], queryFn: () => fn({ data: {} }) });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit Log</h1>
      <p className="text-sm text-slate-500">Append-only record of sensitive admin actions.</p>
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
              <tr>{["When", "Admin", "Action", "Entity", "Details"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
              {(data ?? []).map((r: any) => (
                <tr key={r.id} className="border-t border-slate-800">
                  <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2 text-xs font-mono text-slate-400">{r.admin_id.slice(0, 8)}</td>
                  <td className="px-3 py-2 text-slate-200">{r.action}</td>
                  <td className="px-3 py-2 text-slate-400">{r.entity_type ?? "—"} {r.entity_id ? `· ${r.entity_id.slice(0, 8)}` : ""}</td>
                  <td className="px-3 py-2"><pre className="text-xs text-slate-400 max-w-xl truncate">{JSON.stringify(r.details)}</pre></td>
                </tr>
              ))}
              {!isLoading && (data ?? []).length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">No entries yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
