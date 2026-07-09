import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

export const Route = createFileRoute("/api/public/hooks/paystack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.PAYSTACK_SECRET_KEY;
        if (!key) return new Response("Not configured", { status: 500 });

        const signature = request.headers.get("x-paystack-signature") ?? "";
        const raw = await request.text();
        const expected = createHmac("sha512", key).update(raw).digest("hex");
        const sig = Buffer.from(signature);
        const exp = Buffer.from(expected);
        if (sig.length !== exp.length || !timingSafeEqual(sig, exp)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let evt: any;
        try {
          evt = JSON.parse(raw);
        } catch {
          return new Response("Bad JSON", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let logStatus = "ok";
        let logError: string | null = null;
        const reference = evt?.data?.reference as string | undefined;

        if (evt?.event === "charge.success" && evt?.data?.status === "success") {
          const userId = evt.data.metadata?.user_id as string | undefined;
          const amountNaira = Number(evt.data.amount) / 100;
          if (userId && amountNaira > 0 && reference) {
            const { error } = await supabaseAdmin.rpc("credit_wallet_paystack", {
              p_user_id: userId,
              p_amount: amountNaira,
              p_reference: reference,
            });
            if (error) { logStatus = "failed"; logError = error.message; console.error("credit_wallet_paystack failed:", error.message); }
          } else {
            logStatus = "failed"; logError = "Missing user_id/amount/reference";
          }
        }

        await supabaseAdmin.from("webhook_events").insert({
          provider: "paystack",
          reference: reference ?? null,
          event_type: evt?.event ?? null,
          payload: evt,
          status: logStatus,
          error: logError,
        });
        return new Response("ok");
      },
    },
  },
});
