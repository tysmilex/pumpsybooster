import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/affiliates")({
  head: () => ({ meta: [{ title: "Affiliates — Engageflow" }] }),
  component: () => <Placeholder title="Affiliates" description="Earn commissions by referring new users." />,
});
