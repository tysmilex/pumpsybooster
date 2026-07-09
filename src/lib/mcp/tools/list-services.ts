import { defineTool } from "@lovable.dev/mcp-js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export default defineTool({
  name: "list_services",
  title: "List services",
  description:
    "List active social media marketing services offered by Engageflow, including platform, price per unit (NGN), and quantity limits. Optionally filter by platform.",
  inputSchema: {
    platform: z
      .string()
      .optional()
      .describe("Optional platform filter, e.g. 'instagram', 'tiktok', 'youtube'."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ platform }) => {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    let q = supabase
      .from("services")
      .select("id, platform, name, description, category, price_per_unit, min_quantity, max_quantity")
      .eq("is_active", true)
      .order("platform")
      .order("name");
    if (platform) q = q.ilike("platform", platform);
    const { data, error } = await q;
    if (error) {
      return { content: [{ type: "text", text: error.message }], isError: true };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? []) }],
      structuredContent: { services: data ?? [] },
    };
  },
});
