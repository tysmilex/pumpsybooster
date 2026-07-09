import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PAYSTACK_BASE = "https://api.paystack.co";

/**
 * Initialize a Paystack transaction. Returns { authorization_url, reference }.
 * Amount is in Naira (we convert to kobo for Paystack).
 */
export const initPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number; callbackUrl: string }) => {
    if (!data || typeof data.amount !== "number" || data.amount < 100) {
      throw new Error("Minimum funding is ₦100");
    }
    if (!data.callbackUrl || !/^https?:\/\//.test(data.callbackUrl)) {
      throw new Error("Invalid callback URL");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) throw new Error("Paystack not configured");

    const email = context.claims?.email as string | undefined;
    if (!email) throw new Error("User email missing");

    const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: Math.round(data.amount * 100), // kobo
        currency: "NGN",
        callback_url: data.callbackUrl,
        metadata: { user_id: context.userId, purpose: "wallet_funding" },
      }),
    });
    const json = (await res.json()) as {
      status: boolean;
      message: string;
      data?: { authorization_url: string; reference: string; access_code: string };
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message || "Failed to initialize Paystack transaction");
    }
    return {
      authorization_url: json.data.authorization_url,
      reference: json.data.reference,
    };
  });

/**
 * Verify a Paystack reference and credit the user's wallet (idempotent).
 * Called after user returns from Paystack (webhook is the primary path).
 */
export const verifyPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { reference: string }) => {
    if (!data?.reference) throw new Error("Reference required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) throw new Error("Paystack not configured");

    const res = await fetch(
      `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(data.reference)}`,
      { headers: { Authorization: `Bearer ${key}` } },
    );
    const json = (await res.json()) as {
      status: boolean;
      message: string;
      data?: {
        status: string;
        amount: number;
        currency: string;
        reference: string;
        metadata?: { user_id?: string };
      };
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message || "Verification failed");
    }
    if (json.data.status !== "success") {
      return { credited: false, status: json.data.status };
    }
    const amountNaira = json.data.amount / 100;
    const targetUserId = json.data.metadata?.user_id || context.userId;
    if (targetUserId !== context.userId) {
      throw new Error("Reference does not belong to this user");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("credit_wallet_paystack", {
      p_user_id: targetUserId,
      p_amount: amountNaira,
      p_reference: json.data.reference,
    });
    if (error) throw new Error(error.message);
    return { credited: true, amount: amountNaira, reference: json.data.reference };
  });
