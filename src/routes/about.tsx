import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Globe2, ShieldCheck, Users } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [
    { title: "About Engageflow — Social Media Growth Platform" },
    { name: "description", content: "Learn how Engageflow helps creators, businesses, agencies, and resellers manage social media growth from one place." },
    { property: "og:title", content: "About Engageflow" },
    { property: "og:description", content: "A practical social media growth platform built for creators, businesses, agencies, and resellers." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AboutPage,
});

function AboutPage() {
  return <PublicInfoPage eyebrow="About Engageflow" title="Growth tools built for the way you work" intro="Engageflow brings social media engagement services, order management, wallet funding, and progress tracking into one straightforward platform. It is designed for Nigerian creators and businesses while supporting campaigns across major global networks." sections={[
    { icon: Users, title: "Who we serve", description: "Creators, small businesses, digital marketers, agencies, and resellers can use Engageflow to manage individual or bulk campaigns.", items: ["Tools for one-off and recurring campaigns", "Mass ordering for larger workloads", "A child panel option for resellers", "Account history for clearer record keeping"] },
    { icon: Globe2, title: "Broad platform coverage", description: "The catalog includes engagement options for popular social platforms, with Nigerian-focused choices clearly grouped where available.", items: ["Instagram, TikTok, YouTube, Facebook, X, and more", "Simple category and service selection", "Prices and order limits shown before checkout", "Service details written in plain language"] },
    { icon: BarChart3, title: "Clear order management", description: "Customers can see their wallet balance, order history, current order status, and service details from their account." },
    { icon: ShieldCheck, title: "Responsible account access", description: "Engageflow never asks for your social media password when placing a standard order. Customers should submit only the public link or username requested by the selected service." },
  ]} />;
}