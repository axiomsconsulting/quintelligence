import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * TOP-UP ONLY translate-sync: only translates keys that are missing
 * in target languages. Never overwrites existing translations.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { translations, targetLanguage, targetLanguageName } = await req.json();

    if (!translations || !targetLanguage || !targetLanguageName) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // If we have DB access, filter out already-translated keys
    let keysToTranslate = { ...translations };
    if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const { data: existing } = await supabase
        .from("translations")
        .select("translation_key")
        .eq("language_code", targetLanguage);
      if (existing && existing.length > 0) {
        const existingKeys = new Set(existing.map((r: any) => r.translation_key));
        for (const k of Object.keys(keysToTranslate)) {
          if (existingKeys.has(k)) delete keysToTranslate[k];
        }
      }
    }

    const keys = Object.keys(keysToTranslate);
    if (keys.length === 0) {
      return new Response(JSON.stringify({ translations: {} }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Process in batches of 50 keys
    const batchSize = 50;
    const result: Record<string, string> = {};

    for (let i = 0; i < keys.length; i += batchSize) {
      const batchKeys = keys.slice(i, i + batchSize);
      const batchObj: Record<string, string> = {};
      for (const k of batchKeys) batchObj[k] = keysToTranslate[k];

      const prompt = `You are a professional translator. Translate ALL the following UI text from English to ${targetLanguageName} (${targetLanguage}). These are labels, headings, buttons, menu items, and descriptions from a web application.

RULES:
- Return ONLY a valid JSON object with the same keys, translated values
- Keep technical terms (API, VIN, MSRP, ML, CSV, PDF, URL, JSON, SSE, OAuth, UUID) in English
- Keep brand names (Quintelligence, BusValue) untranslated
- Be concise - these are UI labels, not prose
- Do NOT add any explanation, markdown, or extra text

Input JSON:
${JSON.stringify(batchObj, null, 2)}`;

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
          return new Response(JSON.stringify({ error: "Rate limited. Please try again later." }), {
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (status === 402) {
          return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        console.error("AI gateway error:", status, await response.text());
        throw new Error(`AI gateway returned ${status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || "";

      let jsonStr = content;
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) jsonStr = jsonMatch[1];
      jsonStr = jsonStr.trim();

      try {
        const parsed = JSON.parse(jsonStr);
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string") result[k] = v;
        }
      } catch (parseErr) {
        console.error("Failed to parse batch response:", jsonStr);
        for (const k of batchKeys) result[k] = keysToTranslate[k];
      }
    }

    return new Response(JSON.stringify({ translations: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("translate-sync error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
