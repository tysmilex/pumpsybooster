import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/child-panel")({
  head: () => ({ meta: [{ title: "Child Panel — Engageflow" }] }),
  component: () => <Placeholder title="Child Panel" description="Launch your own reseller panel powered by Engageflow." />,
});
