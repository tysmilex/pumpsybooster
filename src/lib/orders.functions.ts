import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { serviceId: string; link: string; quantity: number }) => {
    if (!d.serviceId || typeof d.serviceId !== "string") throw new Error("Invalid service");
    if (!d.link || typeof d.link !== "string" || d.link.trim().length < 5) throw new Error("A valid link is required");
    if (!Number.isInteger(d.quantity) || d.quantity <= 0) throw new Error("Invalid quantity");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin.rpc("place_order", {
      p_user_id: context.userId,
      p_service_id: data.serviceId,
      p_link: data.link.trim(),
      p_quantity: data.quantity,
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, order };
  });
