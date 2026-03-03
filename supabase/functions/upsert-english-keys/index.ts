import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Missing env");

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { keys } = await req.json();

    if (!keys || typeof keys !== "object") {
      return new Response(JSON.stringify({ error: "Missing keys object" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const entries = Object.entries(keys);
    console.log(`Upserting ${entries.length} English keys`);

    // Batch upsert in chunks of 100
    let inserted = 0;
    let updated = 0;
    const batchSize = 100;

    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      const rows = batch.map(([key, value]) => ({
        language_code: "en",
        translation_key: key,
        translation_value: value as string,
        category: (key as string).split(".")[0] || "general",
      }));

      const { error, count } = await supabase
        .from("translations")
        .upsert(rows, { onConflict: "language_code,translation_key" });

      if (error) {
        console.error(`Batch ${i} error:`, error);
        // Try one by one
        for (const row of rows) {
          const { error: singleErr } = await supabase
            .from("translations")
            .upsert(row, { onConflict: "language_code,translation_key" });
          if (!singleErr) inserted++;
        }
      } else {
        inserted += batch.length;
      }
    }

    return new Response(JSON.stringify({ success: true, total: entries.length, inserted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("upsert-english-keys error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
