import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration missing");
    }
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is required for AI-grounded MSRP lookup");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const body = await req.json();
    const mode = body.mode || "auto-discover"; // "auto-discover" | "specific"
    const specificMakeModels: { make: string; model: string }[] = body.makeModels || [];

    let makeModels: { make: string; model: string }[] = [];

    if (mode === "specific" && specificMakeModels.length > 0) {
      makeModels = specificMakeModels;
    } else {
      // Auto-discover: get all unique make/model combos from comparables and buses
      const { data: compMakes } = await supabase
        .from("scraped_comparables")
        .select("make, model")
        .not("make", "is", null)
        .not("model", "is", null);

      const { data: busMakes } = await supabase
        .from("buses")
        .select("make, model");

      const seen = new Set<string>();
      const all = [...(compMakes || []), ...(busMakes || [])];
      for (const row of all) {
        if (!row.make || !row.model) continue;
        const key = `${row.make.toLowerCase().trim()}|${row.model.toLowerCase().trim()}`;
        if (!seen.has(key)) {
          seen.add(key);
          makeModels.push({ make: row.make.trim(), model: row.model.trim() });
        }
      }
    }

    // Cross-reference with existing MSRP records to find gaps
    const { data: existing } = await supabase
      .from("original_selling_prices")
      .select("make, model, confidence_score");

    const existingSet = new Set<string>();
    if (existing) {
      for (const row of existing) {
        existingSet.add(`${row.make.toLowerCase()}|${row.model.toLowerCase()}`);
      }
    }

    // Filter to only gaps (or low-confidence entries)
    const gaps = makeModels.filter((mm) => {
      const key = `${mm.make.toLowerCase()}|${mm.model.toLowerCase()}`;
      if (!existingSet.has(key)) return true;
      // Also re-populate if existing confidence is low
      const existingRecord = existing?.find(
        (e) => e.make.toLowerCase() === mm.make.toLowerCase() && e.model.toLowerCase() === mm.model.toLowerCase()
      );
      return existingRecord && Number(existingRecord.confidence_score) < 0.6;
    });

    console.log(`Found ${makeModels.length} unique make/models, ${gaps.length} need MSRP data`);

    const summary = { total: gaps.length, added: 0, updated: 0, failed: 0, results: [] as any[] };

    // Process in batches of 3 to avoid rate limits
    const batchSize = 3;
    for (let i = 0; i < gaps.length; i += batchSize) {
      const batch = gaps.slice(i, i + batchSize);

      const promises = batch.map(async (mm) => {
        try {
          const prompt = `You are an expert in European commercial bus and coach pricing.

I need the CURRENT 2025/2026 brand-new list price (MSRP) for this bus/coach model.

Make: ${mm.make}
Model: ${mm.model}

CRITICAL RULES:
1. Return ONLY the current-generation (2025 or 2026 model year) new list price
2. This is the price a transport company would pay TODAY to buy this model NEW from the manufacturer/dealer
3. European market, price in EUR
4. If this exact model is discontinued, use the closest current successor model's price
5. Do NOT guess what older models cost historically — use today's equivalent pricing
6. Include standard configuration (no luxury options)

Reference ranges:
- City buses: €200,000–€400,000
- Touring coaches: €300,000–€500,000+
- Intercity buses: €250,000–€400,000
- Minibuses: €80,000–€200,000
- Electric buses: €350,000–€600,000+

Respond with ONLY a JSON object (no markdown):
{
  "original_price_eur": <number>,
  "confidence": <number 0.5-0.95>,
  "reasoning": "<brief explanation>",
  "vehicle_category": "city_bus" | "touring_coach" | "intercity" | "minibus" | "school_bus",
  "current_model_name": "<the 2025/2026 model name used for pricing>"
}`;

          const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [{ role: "user", content: prompt }],
              temperature: 0.2,
            }),
          });

          if (!aiResponse.ok) {
            const errText = await aiResponse.text();
            console.error(`AI error for ${mm.make} ${mm.model}:`, errText);
            return { make: mm.make, model: mm.model, status: "failed", error: errText };
          }

          const aiData = await aiResponse.json();
          const content = aiData.choices?.[0]?.message?.content || "";

          let cleanContent = content.trim();
          if (cleanContent.startsWith("```")) {
            cleanContent = cleanContent.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
          }

          const parsed = JSON.parse(cleanContent);
          const price = parsed.original_price_eur;
          const confidence = Math.min(0.95, Math.max(0.5, parsed.confidence || 0.7));

          // Sanity check
          if (!price || price < 50000) {
            console.warn(`Price too low for ${mm.make} ${mm.model}: €${price}`);
            return { make: mm.make, model: mm.model, status: "failed", error: "Price below minimum threshold" };
          }

          // Upsert into database
          const { error: upsertError } = await supabase.from("original_selling_prices").upsert(
            {
              make: mm.make,
              model: mm.model,
              original_price_eur: price,
              confidence_score: confidence,
              source: "ai_grounded",
              source_details: `AI grounded 2025/2026 MSRP: ${parsed.reasoning || ""}. Current model: ${parsed.current_model_name || mm.model}`,
              year_from: 2025,
              year_to: 2026,
              price_type: "msrp",
            },
            { onConflict: "make,model,variant,year_from,year_to", ignoreDuplicates: false }
          );

          if (upsertError) {
            // Try insert if upsert fails (no unique constraint match)
            const { error: insertError } = await supabase.from("original_selling_prices").insert({
              make: mm.make,
              model: mm.model,
              original_price_eur: price,
              confidence_score: confidence,
              source: "ai_grounded",
              source_details: `AI grounded 2025/2026 MSRP: ${parsed.reasoning || ""}`,
              year_from: 2025,
              year_to: 2026,
              price_type: "msrp",
            });
            if (insertError) {
              console.error(`DB error for ${mm.make} ${mm.model}:`, insertError);
              return { make: mm.make, model: mm.model, status: "failed", error: insertError.message };
            }
          }

          return {
            make: mm.make,
            model: mm.model,
            status: existingSet.has(`${mm.make.toLowerCase()}|${mm.model.toLowerCase()}`) ? "updated" : "added",
            price,
            confidence,
          };
        } catch (err) {
          console.error(`Error processing ${mm.make} ${mm.model}:`, err);
          return { make: mm.make, model: mm.model, status: "failed", error: String(err) };
        }
      });

      const results = await Promise.all(promises);
      for (const r of results) {
        summary.results.push(r);
        if (r.status === "added") summary.added++;
        else if (r.status === "updated") summary.updated++;
        else summary.failed++;
      }

      // Small delay between batches to avoid rate limits
      if (i + batchSize < gaps.length) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    console.log(`Populate complete: ${summary.added} added, ${summary.updated} updated, ${summary.failed} failed`);

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Populate MSRP error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
