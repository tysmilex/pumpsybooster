import { createFileRoute } from "@tanstack/react-router";
import { Engageflow } from "@/components/engageflow/Engageflow";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Engageflow — Amplify Your Social Presence" },
      { name: "description", content: "Africa's trusted SMM panel for Instagram, TikTok, YouTube, Twitter, Facebook & more. Authentic growth, instant delivery, cheapest prices." },
      { property: "og:title", content: "Engageflow — Amplify Your Social Presence" },
      { property: "og:description", content: "Africa's trusted SMM panel. Authentic followers, likes, views and engagement across every platform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Engageflow,
});
