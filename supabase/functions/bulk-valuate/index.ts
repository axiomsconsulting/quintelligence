import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface BusEntry {
  vin?: string;
  make?: string;
  model?: string;
  year?: number;
  mileage?: number;
  euroNorm?: string;
  conditionRating?: number;
  kw?: number;
  height?: number;
  imageUrl?: string;
  sourceUrl?: string;
}

/**
 * Bulk Valuate Edge Function
 *
 * Modes:
 *  - detect_input: AI analyses raw text to determine type (VINs, URLs, listing data)
 *  - map_csv: AI maps CSV headers to expected bus fields
 *  - fetch_urls: Fetches multiple URLs and extracts bus data + hero images
 */
serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  try {
    const { mode, payload } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    if (mode === "detect_input") {
      return await handleDetectInput(payload, LOVABLE_API_KEY);
    }
    if (mode === "map_csv") {
      return await handleMapCsv(payload, LOVABLE_API_KEY);
    }
    if (mode === "fetch_urls") {
      return await handleFetchUrls(payload, LOVABLE_API_KEY);
    }

    return jsonResp({ error: "Unknown mode" }, 400);
  } catch (e) {
    console.error("bulk-valuate error:", e);
    return jsonResp(
      { error: e instanceof Error ? e.message : "Unknown error" },
      500
    );
  }
});

// ============ detect_input ============
async function handleDetectInput(
  payload: { text: string },
  apiKey: string
) {
  const { text } = payload;

  const resp = await callAI(
    apiKey,
    `You are a data extraction assistant for bus/coach vehicle listings.
Analyse the user's input and determine what type of data they provided.
Return structured JSON via the tool.`,
    `Here is the user input:\n\n${text.slice(0, 8000)}`,
    [
      {
        type: "function",
        function: {
          name: "classify_input",
          description: "Classify the input and extract bus data",
          parameters: {
            type: "object",
            properties: {
              input_type: {
                type: "string",
                enum: ["urls", "vins", "listing_data", "mixed", "unknown"],
                description: "Type of data detected",
              },
              urls: {
                type: "array",
                items: { type: "string" },
                description: "Extracted URLs if found",
              },
              vins: {
                type: "array",
                items: { type: "string" },
                description: "Extracted VINs (17 char alphanumeric) if found",
              },
              buses: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    vin: { type: "string" },
                    make: { type: "string" },
                    model: { type: "string" },
                    year: { type: "number" },
                    mileage: { type: "number" },
                    euroNorm: { type: "string" },
                    conditionRating: { type: "number" },
                    kw: { type: "number" },
                    height: { type: "number" },
                    imageUrl: { type: "string" },
                  },
                },
                description:
                  "Extracted bus data if listing information is present",
              },
              summary: {
                type: "string",
                description: "Brief human-readable summary of what was found",
              },
            },
            required: ["input_type", "summary"],
            additionalProperties: false,
          },
        },
      },
    ],
    { type: "function", function: { name: "classify_input" } }
  );

  return jsonResp(resp);
}

// ============ map_csv ============
async function handleMapCsv(
  payload: { headers: string[]; sampleRows: string[][] },
  apiKey: string
) {
  const { headers, sampleRows } = payload;
  const sample = sampleRows
    .slice(0, 5)
    .map((r) => headers.map((h, i) => `${h}: ${r[i]}`).join(" | "))
    .join("\n");

  const resp = await callAI(
    apiKey,
    `You are a data mapping assistant for bus/coach vehicle data.
Map CSV columns to standardised bus fields. Only map columns you're confident about.`,
    `CSV Headers: ${headers.join(", ")}\n\nSample rows:\n${sample}`,
    [
      {
        type: "function",
        function: {
          name: "map_fields",
          description: "Map CSV headers to bus data fields",
          parameters: {
            type: "object",
            properties: {
              mappings: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    csvHeader: { type: "string" },
                    busField: {
                      type: "string",
                      enum: [
                        "vin",
                        "make",
                        "model",
                        "year",
                        "mileage",
                        "euroNorm",
                        "conditionRating",
                        "kw",
                        "height",
                        "imageUrl",
                        "sourceUrl",
                        "skip",
                      ],
                    },
                    confidence: { type: "number" },
                  },
                  required: ["csvHeader", "busField", "confidence"],
                  additionalProperties: false,
                },
              },
            },
            required: ["mappings"],
            additionalProperties: false,
          },
        },
      },
    ],
    { type: "function", function: { name: "map_fields" } }
  );

  return jsonResp(resp);
}

// ============ fetch_urls ============
async function handleFetchUrls(
  payload: { urls: string[] },
  apiKey: string
) {
  const results: Array<{ url: string; bus?: BusEntry; error?: string }> = [];

  for (const url of payload.urls.slice(0, 20)) {
    try {
      // Fetch the page content
      const pageResp = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (!pageResp.ok) {
        results.push({ url, error: `HTTP ${pageResp.status}` });
        continue;
      }

      const html = await pageResp.text();
      // Extract hero image from og:image or first large image
      const heroImage = extractHeroImage(html, url);

      // Truncate for AI processing
      const textContent = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .slice(0, 6000);

      const aiResult = await callAI(
        apiKey,
        `You are a vehicle listing data extractor for buses and coaches.
Extract all bus/vehicle information from this listing page.
Focus on: VIN, make/brand, model, year, mileage (in km), Euro norm, power (kW), height (meters), condition.`,
        `URL: ${url}\n\nPage content:\n${textContent}`,
        [
          {
            type: "function",
            function: {
              name: "extract_listing",
              description: "Extract bus data from listing",
              parameters: {
                type: "object",
                properties: {
                  vin: { type: "string" },
                  make: { type: "string" },
                  model: { type: "string" },
                  year: { type: "number" },
                  mileage: { type: "number" },
                  euroNorm: { type: "string" },
                  conditionRating: { type: "number" },
                  kw: { type: "number" },
                  height: { type: "number" },
                  found: { type: "boolean" },
                },
                required: ["found"],
                additionalProperties: false,
              },
            },
          },
        ],
        { type: "function", function: { name: "extract_listing" } }
      );

      if (aiResult?.found) {
        results.push({
          url,
          bus: {
            vin: aiResult.vin || undefined,
            make: aiResult.make || undefined,
            model: aiResult.model || undefined,
            year: aiResult.year || undefined,
            mileage: aiResult.mileage || undefined,
            euroNorm: aiResult.euroNorm || undefined,
            conditionRating: aiResult.conditionRating || undefined,
            kw: aiResult.kw || undefined,
            height: aiResult.height || undefined,
            imageUrl: heroImage || undefined,
            sourceUrl: url,
          },
        });
      } else {
        results.push({ url, error: "No bus data found on page" });
      }
    } catch (err) {
      results.push({
        url,
        error: err instanceof Error ? err.message : "Fetch failed",
      });
    }
  }

  return jsonResp({ results });
}

// ============ Helpers ============
function extractHeroImage(html: string, baseUrl: string): string | null {
  // Try og:image first
  const ogMatch = html.match(
    /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i
  );
  if (ogMatch?.[1]) return resolveUrl(ogMatch[1], baseUrl);

  // Try twitter:image
  const twitterMatch = html.match(
    /<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i
  );
  if (twitterMatch?.[1]) return resolveUrl(twitterMatch[1], baseUrl);

  // Try first large image in main content
  const imgMatches = html.matchAll(
    /<img[^>]*src=["']([^"']+)["'][^>]*/gi
  );
  for (const m of imgMatches) {
    const src = m[1];
    // Skip tiny icons, logos, tracking pixels
    if (
      src.includes("logo") ||
      src.includes("icon") ||
      src.includes("pixel") ||
      src.includes("1x1") ||
      src.includes("data:image")
    )
      continue;
    // Check for width/height attributes suggesting it's a main image
    const widthMatch = m[0].match(/width=["']?(\d+)/);
    if (widthMatch && parseInt(widthMatch[1]) < 200) continue;
    return resolveUrl(src, baseUrl);
  }

  return null;
}

function resolveUrl(src: string, base: string): string {
  if (src.startsWith("http")) return src;
  try {
    return new URL(src, base).href;
  } catch {
    return src;
  }
}

async function callAI(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  tools: any[],
  toolChoice: any
): Promise<any> {
  const resp = await fetch(
    "https://ai.gateway.lovable.dev/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools,
        tool_choice: toolChoice,
      }),
    }
  );

  if (!resp.ok) {
    const t = await resp.text();
    console.error("AI error:", resp.status, t);
    if (resp.status === 429) throw new Error("Rate limited, try again later");
    if (resp.status === 402) throw new Error("AI credits exhausted");
    throw new Error(`AI gateway error: ${resp.status}`);
  }

  const data = await resp.json();
  const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
  if (toolCall?.function?.arguments) {
    try {
      return JSON.parse(toolCall.function.arguments);
    } catch {
      return null;
    }
  }
  return null;
}

function jsonResp(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
