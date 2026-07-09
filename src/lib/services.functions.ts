import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

export type ServiceUpsertInput = {
  id?: string;
  platform: string;
  name: string;
  description?: string | null;
  category?: string | null;
  price_per_unit: number;
  min_quantity: number;
  max_quantity: number;
  provider_service_id?: string | null;
  is_active?: boolean;
};

export const upsertService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: ServiceUpsertInput) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const platform = data.platform?.trim();
    const name = data.name?.trim();
    if (!platform || !name) throw new Error("Platform and name are required");
    if (!(data.price_per_unit > 0)) throw new Error("Price per unit must be > 0");
    if (!(data.min_quantity > 0) || !(data.max_quantity >= data.min_quantity))
      throw new Error("Invalid quantity range");

    const row = {
      platform,
      name,
      description: data.description?.trim() || null,
      category: data.category?.trim() || null,
      price_per_unit: data.price_per_unit,
      min_quantity: data.min_quantity,
      max_quantity: data.max_quantity,
      provider_service_id: data.provider_service_id?.trim() || null,
      is_active: data.is_active ?? true,
      price_is_manual: true,
    };

    if (data.id) {
      const { data: updated, error } = await supabaseAdmin.from("services").update(row).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return updated;
    }
    const { data: created, error } = await supabaseAdmin.from("services").insert(row).select().single();
    if (error) throw new Error(error.message);
    return created;
  });

export const toggleServiceActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; is_active: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("services").update({ is_active: data.is_active }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Guard: don't allow delete if any orders reference this service
    const { count } = await supabaseAdmin.from("orders").select("id", { count: "exact", head: true }).eq("service_id", data.id);
    if ((count ?? 0) > 0) throw new Error("Service has orders — hide it instead of deleting.");
    const { error } = await supabaseAdmin.from("services").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
