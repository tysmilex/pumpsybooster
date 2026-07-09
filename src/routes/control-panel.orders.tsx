import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAllOrders, getOrderDetail, adminOrderAction } from "@/lib/admin/admin.functions";
import { useState } from "react";
import { Loader2, Search, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/control-panel/orders")({
  head: () => ({ meta: [{ title: "Orders — Admin" }, { name: "robots", content: "noindex" }] }),
  component: OrdersPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

function OrdersPage() {
  const list = useServerFn(listAllOrders);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const pageSize = 50;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-orders", page, status, search],
    queryFn: () => list({ data: { page, pageSize, status: status || undefined, search: search || undefined } }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <button onClick={() => refetch()} className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-sm"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Link, order id…" className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-md text-sm w-72" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-md text-sm">
          <option value="">All statuses</option>
          {["pending", "processing", "completed", "cancelled", "refunded"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
              <tr>
                {["ID", "Customer", "Service", "Link", "Qty", "Price", "Cost", "Profit", "Status", "Created", ""].map((h) => <th key={h} className="text-left px-3 py-2 whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={11} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
              {(data?.rows ?? []).map((o: any) => {
                const cost = Number(o.provider_cost_ngn || 0);
                const profit = Number(o.price) - cost;
                return (
                  <tr key={o.id} className="border-t border-slate-800 hover:bg-slate-950/40">
                    <td className="px-3 py-2 text-xs font-mono text-slate-400">{o.id.slice(0, 8)}</td>
                    <td className="px-3 py-2 text-slate-300">{o.customer_email}</td>
                    <td className="px-3 py-2 text-slate-300">{o.services?.platform} · {o.services?.name}</td>
                    <td className="px-3 py-2 text-slate-400 truncate max-w-[200px]">{o.link}</td>
                    <td className="px-3 py-2 text-right">{o.quantity}</td>
                    <td className="px-3 py-2 text-right">{money(o.price)}</td>
                    <td className="px-3 py-2 text-right text-amber-400">{money(cost)}</td>
                    <td className={`px-3 py-2 text-right ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{money(profit)}</td>
                    <td className="px-3 py-2"><StatusBadge status={o.status} /></td>
                    <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(o.created_at).toLocaleDateString()}</td>
                    <td className="px-3 py-2"><button onClick={() => setOpenId(o.id)} className="text-xs text-slate-400 hover:text-slate-100">View</button></td>
                  </tr>
                );
              })}
              {!isLoading && (data?.rows ?? []).length === 0 && <tr><td colSpan={11} className="p-6 text-center text-slate-500">No orders</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between items-center p-3 text-xs text-slate-500">
          <span>{data?.count ?? 0} total</span>
          <div className="flex items-center gap-2">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="px-2 py-1 bg-slate-800 rounded disabled:opacity-30">Prev</button>
            <span>Page {page}</span>
            <button disabled={(data?.rows ?? []).length < pageSize} onClick={() => setPage((p) => p + 1)} className="px-2 py-1 bg-slate-800 rounded disabled:opacity-30">Next</button>
          </div>
        </div>
      </div>

      {openId && <OrderDrawer orderId={openId} onClose={() => setOpenId(null)} onChange={() => refetch()} />}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    completed: "bg-emerald-950 text-emerald-300 border-emerald-800",
    processing: "bg-blue-950 text-blue-300 border-blue-800",
    pending: "bg-slate-800 text-slate-300 border-slate-700",
    cancelled: "bg-red-950 text-red-300 border-red-800",
    refunded: "bg-amber-950 text-amber-300 border-amber-800",
  };
  return <span className={`px-2 py-0.5 rounded text-xs border ${map[status] || "bg-slate-800 border-slate-700 text-slate-300"}`}>{status}</span>;
}

function OrderDrawer({ orderId, onClose, onChange }: { orderId: string; onClose: () => void; onChange: () => void }) {
  const detail = useServerFn(getOrderDetail);
  const act = useServerFn(adminOrderAction);
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");

  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-order", orderId], queryFn: () => detail({ data: { orderId } }) });
  const mut = useMutation({
    mutationFn: (action: any) => act({ data: { orderId, ...action } }),
    onSuccess: () => { toast.success("Done"); refetch(); onChange(); qc.invalidateQueries(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div className="w-full max-w-lg bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Order detail</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {isLoading || !data ? <Loader2 className="h-4 w-4 animate-spin" /> : (
          <div className="space-y-4 text-sm">
            <Row label="Order ID" value={data.order.id} />
            <Row label="Customer" value={data.customer?.email ?? data.order.user_id} />
            <Row label="Service" value={`${data.order.services?.platform} — ${data.order.services?.name}`} />
            <Row label="Link" value={data.order.link} />
            <Row label="Quantity" value={data.order.quantity} />
            <Row label="Price" value={money(data.order.price)} />
            <Row label="Provider cost" value={money(data.order.provider_cost_ngn ?? 0)} />
            <Row label="Status" value={data.order.status} />
            <Row label="Provider order" value={data.order.provider_order_id ?? "—"} />
            <Row label="Provider status" value={data.order.provider_status ?? "—"} />
            <Row label="Start count" value={data.order.start_count ?? "—"} />
            <Row label="Remains" value={data.order.remains ?? "—"} />
            {data.order.error_message && (
              <div>
                <div className="text-xs text-slate-500">Error</div>
                <pre className="text-xs bg-slate-950 border border-slate-800 rounded p-2 whitespace-pre-wrap">{data.order.error_message}</pre>
              </div>
            )}
            {data.order.admin_notes && (
              <div>
                <div className="text-xs text-slate-500">Admin notes</div>
                <pre className="text-xs bg-slate-950 border border-slate-800 rounded p-2 whitespace-pre-wrap">{data.order.admin_notes}</pre>
              </div>
            )}
            {data.order.provider_raw && (
              <div>
                <div className="text-xs text-slate-500">Provider raw</div>
                <pre className="text-xs bg-slate-950 border border-slate-800 rounded p-2 max-h-40 overflow-auto">{JSON.stringify(data.order.provider_raw, null, 2)}</pre>
              </div>
            )}

            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="text-xs font-semibold uppercase text-slate-400">Actions</div>
              <div className="flex flex-wrap gap-2">
                <button disabled={mut.isPending} onClick={() => mut.mutate({ action: "resync" })} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs">Resync status</button>
                <button disabled={mut.isPending} onClick={() => mut.mutate({ action: "mark_complete" })} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs">Mark complete</button>
              </div>
              <div className="space-y-2">
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Refund reason" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
                <button disabled={mut.isPending || !reason} onClick={() => mut.mutate({ action: "refund", reason })} className="w-full px-3 py-2 bg-amber-900/40 hover:bg-amber-900/60 border border-amber-800 rounded text-sm">Refund & cancel</button>
              </div>
              <div className="space-y-2">
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
                <button disabled={mut.isPending || !note} onClick={() => { mut.mutate({ action: "add_note", note }); setNote(""); }} className="w-full px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded text-sm">Add note</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200 text-right break-all">{String(value)}</span>
    </div>
  );
}
