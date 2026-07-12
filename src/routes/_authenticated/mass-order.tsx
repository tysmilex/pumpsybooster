import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/mass-order")({
  head: () => ({ meta: [{ title: "Mass Order — Engageflow" }] }),
  component: () => <Placeholder title="Mass Order" description="Place many orders at once from a single form." />,
});
