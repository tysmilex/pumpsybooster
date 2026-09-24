import { createFileRoute } from "@tanstack/react-router";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: [
    { title: "Frequently Asked Questions — Engageflow" },
    { name: "description", content: "Answers to common questions about Engageflow orders, delivery, wallet funding, refills, privacy, and support." },
    { property: "og:title", content: "Engageflow Frequently Asked Questions" },
    { property: "og:description", content: "Helpful answers about orders, delivery, wallet funding, refills, and account support." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: FaqPage,
});

function FaqPage() {
  return <PublicInfoPage eyebrow="FAQ" title="Answers to common questions" intro="Find quick answers about using Engageflow. For an issue involving a specific payment or order, contact support from your account and include the relevant reference." sections={[
    { title: "What information do I need to place an order?", description: "Most services require a public profile, post, video, page, or channel link. The order form shows the expected link type. Never submit your social media password." },
    { title: "How is the charge calculated?", description: "The charge is calculated from the selected service's displayed price and your quantity. The final amount is shown before you submit the order." },
    { title: "How long does delivery take?", description: "Timing varies by service and quantity. Check the average time shown in the service description. Large orders or platform changes may affect delivery speed." },
    { title: "What do Pending, Processing, and Completed mean?", description: "Pending means your order was received. Processing means delivery is underway. Completed means delivery has finished. Cancelled or Refunded means the order could not continue." },
    { title: "What is a refill?", description: "A refill may replace eligible drops during the stated refill period. Refill coverage is service-specific, so check the service description before ordering." },
    { title: "Why should my profile remain public?", description: "The delivery system must be able to reach the submitted link. Keep the relevant profile, post, or channel public until the order is completed." },
    { title: "Can I place several orders at once?", description: "Yes. Mass Order is available for multiple orders. Avoid placing duplicate active orders for the same link and service because delivery counts can overlap." },
    { title: "What should I include in a support request?", description: "Include your order or payment reference, a concise description of the issue, and any useful screenshot. Never send passwords, one-time codes, or full card details." },
  ]} />;
}