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

        if (evt?.event === "charge.success" && evt?.data?.status === "success") {
          const userId = evt.data.metadata?.user_id as string | undefined;
          const amountNaira = Number(evt.data.amount) / 100;
          const reference = evt.data.reference as string;
          if (userId && amountNaira > 0 && reference) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { error } = await supabaseAdmin.rpc("credit_wallet_paystack", {
              p_user_id: userId,
              p_amount: amountNaira,
              p_reference: reference,
            });
            if (error) console.error("credit_wallet_paystack failed:", error.message);
          }
        }
        return new Response("ok");
      },
    },
  },
});
