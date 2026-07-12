import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/tickets")({
  head: () => ({ meta: [{ title: "Tickets — Engageflow" }] }),
  component: () => <Placeholder title="Support Tickets" description="Open and track support requests." />,
});
