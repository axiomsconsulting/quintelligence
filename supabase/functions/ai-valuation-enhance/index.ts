import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BusData {
  make: string;
  model: string;
  year: number;
  mileage: number;
  euroNorm?: string;
  conditionRating?: number;
  vin?: string;
}

interface EnhancementRequest {
  busData: BusData;
  currentPrice: number;
  missingFields?: string[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { busData, currentPrice, missingFields } = (await req.json()) as EnhancementRequest;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are an expert bus valuation analyst with deep knowledge of the European coach and bus market. Your task is to analyze vehicle data and provide:

1. MISSING DATA ESTIMATION: If certain fields are missing, estimate reasonable values based on:
   - Make/model characteristics
   - Year-based depreciation curves
   - Typical usage patterns for buses

2. PRICE REFINEMENT: Suggest a refined price considering:
   - Current market conditions
   - Demand for this specific make/model/age combination
   - Euro emission standards impact
   - Condition factors

3. COMPARABLE EVIDENCE: Suggest 2-3 realistic comparable sales that would support your valuation.

Always provide your reasoning with confidence levels. Use the Polaris star (✦) symbol to mark AI-generated suggestions.`;

    const userPrompt = `Analyze this bus for valuation enhancement:

**Vehicle Details:**
- Make: ${busData.make}
- Model: ${busData.model}
- Year: ${busData.year}
- Mileage: ${busData.mileage?.toLocaleString() || "MISSING"} km
- Euro Norm: ${busData.euroNorm || "MISSING"}
- Condition: ${busData.conditionRating || "MISSING"}/10
${busData.vin ? `- VIN: ${busData.vin}` : ""}

**Current Valuation:** €${currentPrice.toLocaleString()}

${missingFields && missingFields.length > 0 ? `**Missing Fields to Estimate:** ${missingFields.join(", ")}` : ""}

Please provide:
1. Estimated values for any missing fields with confidence %
2. A refined price recommendation with reasoning
3. 2-3 comparable bus sales that support this valuation
4. Key market insights affecting this valuation

Format your response as JSON with this structure:
{
  "estimatedFields": [
    { "field": "mileage", "value": 450000, "confidence": 65, "reasoning": "..." }
  ],
  "refinedPrice": 35000,
  "priceConfidence": 75,
  "priceReasoning": "...",
  "comparables": [
    { "make": "...", "model": "...", "year": 2018, "price": 32000, "similarity": 85, "notes": "..." }
  ],
  "marketInsights": ["insight 1", "insight 2"]
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits depleted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response
    let parsedResponse;
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      const jsonStr = jsonMatch ? jsonMatch[1].trim() : content.trim();
      parsedResponse = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      // Return a fallback response
      parsedResponse = {
        estimatedFields: [],
        refinedPrice: currentPrice,
        priceConfidence: 50,
        priceReasoning: "Unable to parse AI response. Using current valuation.",
        comparables: [],
        marketInsights: ["AI analysis incomplete - manual review recommended"],
      };
    }

    return new Response(JSON.stringify(parsedResponse), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("AI enhancement error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
