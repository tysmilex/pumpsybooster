import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/request-service")({
  head: () => ({ meta: [{ title: "Request Service — Engageflow" }] }),
  component: () => <Placeholder title="Request a Service" description="Suggest a service you'd like us to add." />,
});
