import { createFileRoute } from "@tanstack/react-router";
import { runCatalogImport } from "@/lib/smm.functions";

export const Route = createFileRoute("/api/public/hooks/sync-services")({
  server: {
    handlers: {
      POST: async () => {
        try {
          // Cron: refresh prices/limits on existing mappings only. New services are added by admin via the UI.
          const summary = await runCatalogImport({ createNew: false });
          return Response.json({ ok: true, ...summary });
        } catch (e: any) {
          return Response.json({ ok: false, error: e?.message ?? "sync failed" }, { status: 500 });
        }
      },
    },
  },
});
