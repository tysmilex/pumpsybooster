import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, LifeBuoy, ListOrdered, ShieldAlert } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";
import { AccessDoctor } from "@/components/engageflow/AccessDoctor";

export const Route = createFileRoute("/support")({
  head: () => ({ meta: [
    { title: "Support — Engageflow" },
    { name: "description", content: "Get help with Engageflow orders, wallet funding, account access, and service questions — including an AI troubleshooter for account access problems." },
    { property: "og:title", content: "Engageflow Support" },
    { property: "og:description", content: "Get help with orders, payments, account access, and service questions — with AI-powered account access troubleshooting." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SupportPage,
});

function SupportPage() {
  return <PublicInfoPage eyebrow="Support" title="Help when you need it" intro="The fastest way to get account-specific help is through the ticket area inside your Engageflow account. Choose the closest topic and include enough information for the team to investigate." sections={[
    { icon: ListOrdered, title: "Order help", description: "For a delayed, partial, cancelled, or incorrect order, include the Engageflow order reference, submitted link, and a short explanation. Check the order's current status first." },
    { icon: CreditCard, title: "Payment and wallet help", description: "For a payment that is not reflected in your wallet, include the payment reference, amount, date, and the status shown by your payment provider. Do not share full card details." },
    { icon: LifeBuoy, title: "Service guidance", description: "If you are unsure which service fits your goal, mention the social platform, desired result, target quantity, and whether the account or content is public." },
    { icon: ShieldAlert, title: "Account safety", description: "Engageflow support will not ask for your password, one-time code, or complete payment-card information. Keep those details private." },
  ]}>
    <AccessDoctor />
    <div className="rounded-2xl border border-primary/30 bg-primary-light p-6 sm:p-8"><h2 className="text-xl font-bold">Contact support from your account</h2><p className="mt-2 text-muted-foreground">Sign in to create a ticket and keep all replies connected to your account.</p><Link to="/tickets" className="btn-primary mt-5">Open support tickets</Link></div>
  </PublicInfoPage>;
}