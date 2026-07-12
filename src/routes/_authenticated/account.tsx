import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Account — Engageflow" }] }),
  component: () => <Placeholder title="Account" description="Manage your profile, password, and security settings." />,
});
