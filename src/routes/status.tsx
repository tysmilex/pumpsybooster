import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Clock3, CreditCard, ListChecks } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";

export const Route = createFileRoute("/status")({
  head: () => ({ meta: [
    { title: "Platform and Order Status — Engageflow" },
    { name: "description", content: "Understand Engageflow platform areas and the order statuses shown in your account." },
    { property: "og:title", content: "Engageflow Status Guide" },
    { property: "og:description", content: "Understand platform areas, order processing states, and where to check account-specific updates." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: StatusPage,
});

function StatusPage() {
  return <PublicInfoPage eyebrow="Status" title="Understand service and order progress" intro="This page explains the status information available in Engageflow. For live updates on a specific purchase, sign in and check the Orders or Add Funds page." sections={[
    { icon: ListChecks, title: "Order status", description: "Every order has its own progress state in the Orders page.", items: ["Pending: received and awaiting processing", "Processing: delivery is underway", "Completed: delivery has finished", "Cancelled or Refunded: the order could not continue"] },
    { icon: CreditCard, title: "Payment status", description: "Payment confirmation and wallet credit are shown in Add Funds. Keep the payment reference if you need help with a completed payment that is not reflected." },
    { icon: Clock3, title: "Expected delivery", description: "Average completion time is shown per service where available. It is an estimate rather than a guarantee, and larger quantities may take longer." },
    { icon: CircleCheck, title: "Getting an account-specific update", description: "Open the relevant order first. If the displayed status has not changed beyond the service's expected time, create a support ticket with the order reference." },
  ]} />;
}