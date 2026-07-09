import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listCustomers, getCustomerDetail, adjustWallet, setCustomerStatus } from "@/lib/admin/admin.functions";
import { useState } from "react";
import { Loader2, X, Search } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/control-panel/customers")({
  head: () => ({ meta: [{ title: "Customers — Admin" }, { name: "robots", content: "noindex" }] }),
  component: CustomersPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

function CustomersPage() {
  const list = useServerFn(listCustomers);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-customers"], queryFn: () => list({}) });
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const filtered = (data ?? []).filter((c: any) => !q || (c.email ?? "").toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Customers</h1>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email…" className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-md text-sm w-72" />
        </div>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
              <tr>{["Email", "Signup", "Orders", "Spent", "Wallet", "Status", ""].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={7} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
              {filtered.map((c: any) => (
                <tr key={c.id} className="border-t border-slate-800 hover:bg-slate-950/40">
                  <td className="px-3 py-2 text-slate-200">{c.email}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(c.created_at).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-right">{c.total_orders}</td>
                  <td className="px-3 py-2 text-right">{money(c.total_spent)}</td>
                  <td className="px-3 py-2 text-right">{money(c.wallet_balance)}</td>
                  <td className="px-3 py-2"><span className={`text-xs px-2 py-0.5 rounded border ${c.status === "active" ? "bg-emerald-950 text-emerald-300 border-emerald-800" : c.status === "suspended" ? "bg-amber-950 text-amber-300 border-amber-800" : "bg-red-950 text-red-300 border-red-800"}`}>{c.status}</span></td>
                  <td className="px-3 py-2"><button onClick={() => setOpenId(c.id)} className="text-xs text-slate-400 hover:text-slate-100">Manage</button></td>
                </tr>
              ))}
              {!isLoading && filtered.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-slate-500">No customers</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {openId && <CustomerDrawer userId={openId} onClose={() => setOpenId(null)} onChange={() => refetch()} />}
    </div>
  );
}

function CustomerDrawer({ userId, onClose, onChange }: { userId: string; onClose: () => void; onChange: () => void }) {
  const detail = useServerFn(getCustomerDetail);
  const adjust = useServerFn(adjustWallet);
  const setStatus = useServerFn(setCustomerStatus);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-customer", userId], queryFn: () => detail({ data: { userId } }) });
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const adjustMut = useMutation({
    mutationFn: () => adjust({ data: { userId, amount: Number(amount), reason } }),
    onSuccess: () => { toast.success("Wallet adjusted"); setAmount(""); setReason(""); refetch(); onChange(); },
    onError: (e: any) => toast.error(e.message),
  });

  const statusMut = useMutation({
    mutationFn: (status: "active" | "suspended" | "banned") => setStatus({ data: { userId, status } }),
    onSuccess: () => { toast.success("Status updated"); refetch(); onChange(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div className="w-full max-w-lg bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Customer</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {isLoading || !data ? <Loader2 className="h-4 w-4 animate-spin" /> : (
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-slate-500 text-xs">Email</div>
              <div className="text-slate-100">{data.user?.email}</div>
            </div>
            <div>
              <div className="text-slate-500 text-xs">Wallet balance</div>
              <div className="text-xl font-semibold">{money(data.wallet?.balance ?? 0)}</div>
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <div className="text-xs uppercase text-slate-400 font-semibold">Adjust wallet</div>
              <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="Amount (negative to deduct)" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
              <button disabled={adjustMut.isPending || !amount || !reason} onClick={() => adjustMut.mutate()} className="w-full px-3 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Apply</button>
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <div className="text-xs uppercase text-slate-400 font-semibold">Account status</div>
              <div className="flex gap-2">
                <button onClick={() => statusMut.mutate("active")} className="flex-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded text-sm">Active</button>
                <button onClick={() => statusMut.mutate("suspended")} className="flex-1 px-3 py-2 bg-amber-900/40 hover:bg-amber-900/60 border border-amber-800 rounded text-sm">Suspend</button>
                <button onClick={() => statusMut.mutate("banned")} className="flex-1 px-3 py-2 bg-red-900/40 hover:bg-red-900/60 border border-red-800 rounded text-sm">Ban</button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800">
              <div className="text-xs uppercase text-slate-400 font-semibold mb-2">Orders ({data.orders.length})</div>
              <div className="space-y-1 max-h-48 overflow-auto">
                {data.orders.map((o: any) => (
                  <div key={o.id} className="flex justify-between text-xs py-1 border-b border-slate-800">
                    <span className="text-slate-400 truncate">{o.services?.name}</span>
                    <span>{money(o.price)}</span>
                    <span className="text-slate-500">{o.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800">
              <div className="text-xs uppercase text-slate-400 font-semibold mb-2">Funding ({data.funding.length})</div>
              <div className="space-y-1 max-h-48 overflow-auto">
                {data.funding.map((f: any) => (
                  <div key={f.id} className="flex justify-between text-xs py-1 border-b border-slate-800">
                    <span className="text-slate-400">{f.method}</span>
                    <span>{money(f.amount)}</span>
                    <span className="text-slate-500">{f.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
