export function ProviderBadge({ provider }: { provider?: string | null }) {
  const code = String(provider ?? "").toLowerCase();
  const map: Record<string, { label: string; cls: string }> = {
    thekclaut: { label: "Klaut", cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
    n1panel: { label: "N1Panel", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  };
  const { label, cls } = map[code] ?? { label: provider || "—", cls: "bg-slate-500/15 text-slate-300 border-slate-500/30" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider ${cls}`}>
      {label}
    </span>
  );
}
