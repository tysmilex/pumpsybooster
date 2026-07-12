import { Construction } from "lucide-react";

export function Placeholder({ title, description }: { title: string; description?: string }) {
  return (
    <div className="animate-float-up">
      <h1 className="text-2xl sm:text-3xl font-black">{title}</h1>
      <p className="text-muted-foreground mt-1">{description ?? "This page is coming soon."}</p>
      <div className="mt-8 rounded-3xl border border-dashed border-border bg-card p-10 flex flex-col items-center justify-center text-center gap-3">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#fff4ee] text-[#ff6b35]">
          <Construction className="h-6 w-6" />
        </div>
        <div className="font-bold">Coming soon</div>
        <div className="text-sm text-muted-foreground max-w-md">
          We're building this out — check back shortly. In the meantime, everything else in
          your panel works as normal.
        </div>
      </div>
    </div>
  );
}
