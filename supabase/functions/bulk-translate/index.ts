import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!LOVABLE_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Missing required environment variables");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get optional target language filter from request
    let targetLangs: string[] | null = null;
    try {
      const body = await req.json();
      if (body.languages) targetLangs = body.languages;
    } catch { /* no body is fine */ }

    // 1. Get all English translations
    const { data: enRows, error: enErr } = await supabase
      .from("translations")
      .select("translation_key, translation_value")
      .eq("language_code", "en")
      .order("translation_key");
    if (enErr) throw enErr;

    const enMap: Record<string, string> = {};
    for (const r of enRows) enMap[r.translation_key] = r.translation_value;
    const allKeys = Object.keys(enMap);
    console.log(`Found ${allKeys.length} English keys`);

    // 2. Get all active languages (excluding English)
    const { data: langs, error: langErr } = await supabase
      .from("supported_languages")
      .select("language_code, language_name")
      .eq("is_active", true)
      .neq("language_code", "en");
    if (langErr) throw langErr;

    const activeLangs = targetLangs
      ? langs.filter((l: any) => targetLangs!.includes(l.language_code))
      : langs;

    console.log(`Translating to ${activeLangs.length} languages`);

    const results: Record<string, { total: number; inserted: number }> = {};

    for (const lang of activeLangs) {
      const langCode = lang.language_code;
      const langName = lang.language_name;
      console.log(`Processing ${langName} (${langCode})...`);

      // 3. Get existing translations for this language
      const { data: existing } = await supabase
        .from("translations")
        .select("translation_key")
        .eq("language_code", langCode);

      const existingKeys = new Set((existing || []).map((r: any) => r.translation_key));
      const missingKeys = allKeys.filter(k => !existingKeys.has(k));

      if (missingKeys.length === 0) {
        console.log(`  ${langName}: all keys already translated`);
        results[langCode] = { total: allKeys.length, inserted: 0 };
        continue;
      }

      console.log(`  ${langName}: ${missingKeys.length} keys to translate`);

      // 4. Translate in batches of 40
      const batchSize = 40;
      let insertedCount = 0;

      for (let i = 0; i < missingKeys.length; i += batchSize) {
        const batchKeys = missingKeys.slice(i, i + batchSize);
        const batchObj: Record<string, string> = {};
        for (const k of batchKeys) batchObj[k] = enMap[k];

        const prompt = `Translate ALL the following UI text from English to ${langName} (${langCode}). These are labels, headings, buttons, menu items, and descriptions from a bus valuation web application.

RULES:
- Return ONLY a valid JSON object with the same keys, translated values
- Keep technical terms (API, VIN, MSRP, ML, CSV, PDF, URL, JSON, SSE, OAuth, UUID, MAE, RMSE, R²) in English
- Keep brand names (Quintelligence, BusValue) untranslated
- Be concise - these are UI labels, not prose
- Do NOT add any explanation, markdown, or extra text

Input JSON:
${JSON.stringify(batchObj, null, 2)}`;

        try {
          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                { role: "system", content: "You are a professional UI translator. Return ONLY valid JSON." },
                { role: "user", content: prompt },
              ],
            }),
          });

          if (!response.ok) {
            const status = response.status;
            if (status === 429) {
              console.log(`  Rate limited, waiting 30s...`);
              await new Promise(r => setTimeout(r, 30000));
              i -= batchSize; // retry
              continue;
            }
            console.error(`  AI error ${status}`);
            continue;
          }

          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || "";

          let jsonStr = content;
          const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
          if (jsonMatch) jsonStr = jsonMatch[1];
          jsonStr = jsonStr.trim();

          const parsed = JSON.parse(jsonStr);
          const rows = [];
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string" && batchKeys.includes(k)) {
              rows.push({
                language_code: langCode,
                translation_key: k,
                translation_value: v,
                category: k.split(".")[0] || "general",
              });
            }
          }

          if (rows.length > 0) {
            const { error: insertErr } = await supabase
              .from("translations")
              .upsert(rows, { onConflict: "language_code,translation_key", ignoreDuplicates: true });
            if (insertErr) {
              // Fallback: insert one by one
              for (const row of rows) {
                await supabase.from("translations").upsert(row, { onConflict: "language_code,translation_key", ignoreDuplicates: true });
              }
            }
            insertedCount += rows.length;
          }
        } catch (parseErr) {
          console.error(`  Parse error for batch ${i}:`, parseErr);
        }

        // Small delay between batches to avoid rate limits
        await new Promise(r => setTimeout(r, 2000));
      }

      results[langCode] = { total: allKeys.length, inserted: insertedCount };
      console.log(`  ${langName}: inserted ${insertedCount} translations`);
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("bulk-translate error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
