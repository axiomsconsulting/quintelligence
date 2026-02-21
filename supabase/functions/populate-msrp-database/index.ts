import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Major European bus/coach manufacturers and their well-known model lines
const KNOWN_MANUFACTURERS: Record<string, string[]> = {
  "Mercedes-Benz": ["Tourismo", "Travego", "Intouro", "Citaro", "Sprinter City", "eCitaro", "Conecto"],
  "MAN": ["Lion's Coach", "Lion's City", "Lion's Intercity", "Lion's Regio", "TGE Coach"],
  "Setra": ["S 515 HD", "S 516 HDH", "S 511 HD", "S 531 DT", "MultiClass", "ComfortClass"],
  "Volvo": ["9700", "9900", "8900", "7900 Electric", "7900 Hybrid"],
  "Scania": ["Interlink", "Touring", "Citywide"],
  "Iveco": ["Crossway", "Evadys", "Magelys", "Crealis", "E-Way"],
  "Irizar": ["i6S", "i8", "ie bus", "ie tram"],
  "Van Hool": ["EX", "TX", "CX", "A-Series"],
  "Neoplan": ["Cityliner", "Tourliner", "Skyliner"],
  "Solaris": ["Urbino", "Urbino Electric", "InterUrbino", "Trollino"],
  "VDL": ["Futura FHD2", "Futura FDD2", "Citea LLE", "Citea Electric"],
  "Temsa": ["HD", "LD", "MD9", "Avenue", "Safari"],
  "Otokar": ["Territo", "Kent", "Vectio"],
  "Alexander Dennis": ["Enviro200", "Enviro400", "Enviro500"],
  "Yutong": ["T12", "T15", "E12", "U12"],
  "BYD": ["eBus 12m", "eBus 18m", "C9"],
  "Bova": ["Futura", "Magiq", "Synergy"],
  "DAF": ["SB200", "SB250"],
  "Heuliez": ["GX 137", "GX 337", "GX 437"],
  "Optare": ["Solo", "Versa", "MetroDecker"],
  "King Long": ["C12", "C10", "C9"],
  "Irisbus": ["Crossway", "Evadys", "Magelys"],
  "Renault": ["Master Bus", "Citybus"],
  "Beulas": ["Aura", "Glory", "Jewel", "Mythos"],
  "BredaMenarinibus": ["Avancity", "Vivacity"],
  "Caetano": ["Levante", "Cobus", "H2.City Gold"],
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
    const mode = body.mode || "auto-discover"; // "auto-discover" | "specific" | "discover-new"
    const specificMakeModels: { make: string; model: string }[] = body.makeModels || [];

    let makeModels: { make: string; model: string }[] = [];

    if (mode === "discover-new") {
      // Discover new manufacturers, models & variants NOT already in the MSRP database
      const { data: existing } = await supabase
        .from("original_selling_prices")
        .select("make, model");
      
      const existingSet = new Set<string>();
      if (existing) {
        for (const row of existing) {
          existingSet.add(`${row.make.toLowerCase()}|${row.model.toLowerCase()}`);
        }
      }

      // Add all known manufacturer models that are not yet in the database
      for (const [make, models] of Object.entries(KNOWN_MANUFACTURERS)) {
        for (const model of models) {
          const key = `${make.toLowerCase()}|${model.toLowerCase()}`;
          if (!existingSet.has(key)) {
            makeModels.push({ make, model });
          }
        }
      }

      console.log(`Discover-new mode: found ${makeModels.length} new models to add`);
    } else if (mode === "specific" && specificMakeModels.length > 0) {
      makeModels = specificMakeModels;
    } else {
      // Auto-discover from comparables and buses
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

    // For auto-discover and specific modes, filter to gaps
    let gaps = makeModels;
    if (mode !== "discover-new") {
      const { data: existing } = await supabase
        .from("original_selling_prices")
        .select("make, model, confidence_score");

      const existingSet = new Set<string>();
      if (existing) {
        for (const row of existing) {
          existingSet.add(`${row.make.toLowerCase()}|${row.model.toLowerCase()}`);
        }
      }

      gaps = makeModels.filter((mm) => {
        const key = `${mm.make.toLowerCase()}|${mm.model.toLowerCase()}`;
        if (!existingSet.has(key)) return true;
        const existingRecord = existing?.find(
          (e) => e.make.toLowerCase() === mm.make.toLowerCase() && e.model.toLowerCase() === mm.model.toLowerCase()
        );
        return existingRecord && Number(existingRecord.confidence_score) < 0.6;
      });
    }

    console.log(`Processing ${gaps.length} make/model combinations`);

    const summary = { total: gaps.length, added: 0, updated: 0, failed: 0, results: [] as any[] };

    // Process in batches of 3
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
  "current_model_name": "<the 2025/2026 model name used for pricing>",
  "variants": ["<variant1>", "<variant2>"]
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

          if (!price || price < 50000) {
            console.warn(`Price too low for ${mm.make} ${mm.model}: €${price}`);
            return { make: mm.make, model: mm.model, status: "failed", error: "Price below minimum threshold" };
          }

          // Insert main record
          const { error: insertError } = await supabase.from("original_selling_prices").insert({
            make: mm.make,
            model: mm.model,
            original_price_eur: price,
            confidence_score: confidence,
            source: "ai_grounded",
            source_details: `AI grounded 2025/2026 MSRP: ${parsed.reasoning || ""}. Current model: ${parsed.current_model_name || mm.model}`,
            year_from: 2025,
            year_to: 2026,
            price_type: "msrp",
          });

          if (insertError) {
            // Try upsert-like update
            const { error: updateError } = await supabase.from("original_selling_prices")
              .update({
                original_price_eur: price,
                confidence_score: confidence,
                source: "ai_grounded",
                source_details: `AI grounded 2025/2026 MSRP: ${parsed.reasoning || ""}`,
              })
              .ilike("make", mm.make)
              .ilike("model", mm.model);
            
            if (updateError) {
              console.error(`DB error for ${mm.make} ${mm.model}:`, updateError);
              return { make: mm.make, model: mm.model, status: "failed", error: updateError.message };
            }
            return { make: mm.make, model: mm.model, status: "updated", price, confidence };
          }

          return {
            make: mm.make,
            model: mm.model,
            status: "added",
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
