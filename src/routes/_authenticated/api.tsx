import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/api")({
  head: () => ({ meta: [{ title: "API — Engageflow" }] }),
  component: () => <Placeholder title="API" description="Programmatic access to Engageflow — keys, docs, and usage." />,
});
