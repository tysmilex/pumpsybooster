import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Admin only");
}

export const approveFunding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { fundingId: string }) => {
    if (!d.fundingId || typeof d.fundingId !== "string") throw new Error("Invalid funding id");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("approve_funding", {
      p_admin_id: context.userId,
      p_funding_id: data.fundingId,
    });
    if (error) throw new Error(error.message);
    return row;
  });

export const rejectFunding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { fundingId: string; reason: string }) => {
    if (!d.fundingId || typeof d.fundingId !== "string") throw new Error("Invalid funding id");
    const reason = typeof d.reason === "string" ? d.reason.slice(0, 500) : "";
    return { fundingId: d.fundingId, reason };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("reject_funding", {
      p_admin_id: context.userId,
      p_funding_id: data.fundingId,
      p_reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return row;
  });
