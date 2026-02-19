import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PriceLookupRequest {
  make: string;
  model: string;
  variant?: string;
  year?: number;
}

interface PriceLookupResponse {
  success: boolean;
  source: 'database' | 'ai' | 'fallback';
  originalPrice: number;
  confidence: number;
  details: {
    make: string;
    model: string;
    variant?: string;
    yearRange?: string;
    sourceDetails?: string;
  };
  aiReasoning?: string;
}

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
    
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    const { make, model, variant, year } = await req.json() as PriceLookupRequest;
    
    if (!make || !model) {
      return new Response(
        JSON.stringify({ success: false, error: "Make and model are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    console.log(`Looking up price for: ${make} ${model} ${variant || ''} (${year || 'any year'})`);
    
    // Step 1: Check database for exact match
    let query = supabase
      .from('original_selling_prices')
      .select('*')
      .ilike('make', make)
      .ilike('model', `%${model}%`);
    
    if (variant) {
      query = query.or(`variant.ilike.%${variant}%,variant.is.null`);
    }
    
    if (year) {
      query = query.or(`and(year_from.lte.${year},year_to.gte.${year}),and(year_from.is.null,year_to.is.null)`);
    }
    
    const { data: exactMatches, error: dbError } = await query.order('confidence_score', { ascending: false });
    
    if (dbError) {
      console.error("Database query error:", dbError);
    }
    
    // If we have a high-confidence match (>=70%), use it
    if (exactMatches && exactMatches.length > 0) {
      const bestMatch = exactMatches[0];
      const confidence = Number(bestMatch.confidence_score);
      
      if (confidence >= 0.70) {
        console.log(`Found high-confidence match: €${bestMatch.original_price_eur} (${(confidence * 100).toFixed(0)}%)`);
        
        return new Response(
          JSON.stringify({
            success: true,
            source: 'database',
            originalPrice: Number(bestMatch.original_price_eur),
            confidence,
            details: {
              make: bestMatch.make,
              model: bestMatch.model,
              variant: bestMatch.variant || undefined,
              yearRange: bestMatch.year_from && bestMatch.year_to 
                ? `${bestMatch.year_from}-${bestMatch.year_to}` 
                : undefined,
              sourceDetails: bestMatch.source_details || bestMatch.source,
            }
          } as PriceLookupResponse),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    
    // Step 2: Try fuzzy match on make only
    const { data: makeMatches } = await supabase
      .from('original_selling_prices')
      .select('*')
      .ilike('make', make)
      .order('confidence_score', { ascending: false })
      .limit(5);
    
    // Calculate average price for the make as a fallback
    let makeAveragePrice = 0;
    let makeAverageConfidence = 0.50;
    
    if (makeMatches && makeMatches.length > 0) {
      const prices = makeMatches.map(m => Number(m.original_price_eur));
      makeAveragePrice = prices.reduce((a, b) => a + b, 0) / prices.length;
      makeAverageConfidence = 0.55; // Lower confidence for make-only average
    }
    
    // Step 3: Use AI to estimate if no good database match
    if (!LOVABLE_API_KEY) {
      console.log("No LOVABLE_API_KEY - using fallback or make average");
      
      if (makeAveragePrice > 0) {
        return new Response(
          JSON.stringify({
            success: true,
            source: 'database',
            originalPrice: Math.round(makeAveragePrice),
            confidence: makeAverageConfidence,
            details: {
              make,
              model,
              sourceDetails: `Average for ${make} models (no exact match found)`,
            }
          } as PriceLookupResponse),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Ultimate fallback
      return new Response(
        JSON.stringify({
          success: true,
          source: 'fallback',
          originalPrice: 280000, // European coach average
          confidence: 0.40,
          details: {
            make,
            model,
            sourceDetails: 'Default European coach baseline (no data available)',
          }
        } as PriceLookupResponse),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // Call AI for price estimation
    console.log("Querying AI for original selling price...");
    
    const prompt = `You are an expert in European commercial bus and coach ORIGINAL FACTORY pricing.

CRITICAL: I need the ORIGINAL BRAND-NEW FACTORY PRICE (MSRP) — the price when this vehicle was FIRST SOLD NEW from the manufacturer/dealer. This is NOT the current used/secondhand market value.

For reference:
- A new European touring coach typically costs €250,000–€450,000
- A new city bus typically costs €200,000–€350,000
- A new minibus typically costs €80,000–€150,000
- Even budget coaches cost at least €150,000 new

Vehicle to price AS NEW:
Make: ${make}
Model: ${model}
${variant ? `Variant: ${variant}` : ''}
${year ? `Manufacturing year: ${year}` : 'Year: 2018-2023 (typical)'}

IMPORTANT RULES:
1. Return the price THIS VEHICLE COST WHEN BRAND NEW from the factory/dealer
2. Do NOT return the current secondhand/used market value
3. A 15-year-old bus worth €15,000 today may have cost €300,000+ when new — I want the €300,000 figure
4. European market, prices in EUR
5. Include standard options for the model class
6. Consider vehicle category: city bus, intercity, touring coach, minibus

Respond with ONLY a JSON object (no markdown):
{
  "original_price_eur": <number - MUST be the brand-new factory price>,
  "confidence": <number between 0.5 and 0.95>,
  "reasoning": "<brief explanation of how you determined the NEW price>",
  "price_type": "msrp" | "estimated" | "market_average"
}`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "user", content: prompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!aiResponse.ok) {
      console.error("AI API error:", await aiResponse.text());
      
      // Fallback to make average or default
      if (makeAveragePrice > 0) {
        return new Response(
          JSON.stringify({
            success: true,
            source: 'database',
            originalPrice: Math.round(makeAveragePrice),
            confidence: makeAverageConfidence,
            details: {
              make,
              model,
              sourceDetails: `Average for ${make} models`,
            }
          } as PriceLookupResponse),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({
          success: true,
          source: 'fallback',
          originalPrice: 280000,
          confidence: 0.40,
          details: {
            make,
            model,
            sourceDetails: 'Default European coach baseline',
          }
        } as PriceLookupResponse),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || '';
    
    // Parse AI response
    let aiPrice = 280000;
    let aiConfidence = 0.65;
    let aiReasoning = '';
    
    try {
      // Clean the response - remove markdown code blocks if present
      let cleanContent = content.trim();
      if (cleanContent.startsWith('```')) {
        cleanContent = cleanContent.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
      }
      
      const parsed = JSON.parse(cleanContent);
      aiPrice = parsed.original_price_eur || 280000;
      aiConfidence = Math.min(0.90, Math.max(0.50, parsed.confidence || 0.65));
      aiReasoning = parsed.reasoning || '';
      
      // SANITY CHECK: New European buses/coaches cost at minimum €80,000
      // If AI returned less than €80,000, it likely returned current used market value
      if (aiPrice < 80000) {
        console.warn(`AI MSRP sanity check: €${aiPrice} is too low for a new bus. Likely returned current market value.`);
        // Use make average if available, otherwise bump to reasonable minimum
        if (makeAveragePrice > 0 && makeAveragePrice > aiPrice) {
          aiPrice = Math.max(makeAveragePrice, 200000);
        } else {
          aiPrice = 280000; // Default European coach MSRP
        }
        aiConfidence = Math.min(aiConfidence, 0.55);
        aiReasoning += ' [Corrected: original AI estimate appeared to be current market value, not MSRP]';
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      const priceMatch = content.match(/(\d{2,3}[,.]?\d{3})/);
      if (priceMatch) {
        aiPrice = parseInt(priceMatch[1].replace(/[,.]/g, ''));
        if (aiPrice < 80000) aiPrice = 280000; // Sanity check
        aiConfidence = 0.55;
      }
    }
    
    console.log(`AI estimated: €${aiPrice} (${(aiConfidence * 100).toFixed(0)}% confidence)`);
    
    // Step 4: Store AI result in database for future use
    try {
      const { error: insertError } = await supabase
        .from('original_selling_prices')
        .upsert({
          make,
          model,
          variant: variant || null,
          year_from: year ? year - 2 : 2015,
          year_to: year ? year + 2 : 2025,
          original_price_eur: aiPrice,
          confidence_score: aiConfidence,
          source: 'ai',
          source_details: `AI estimated: ${aiReasoning}`,
          price_type: 'estimated',
        }, {
          onConflict: 'make,model,variant,year_from,year_to',
          ignoreDuplicates: false,
        });
      
      if (insertError) {
        console.error("Failed to store AI price:", insertError);
      } else {
        console.log("Stored AI price for future lookups");
      }
    } catch (storeError) {
      console.error("Error storing AI price:", storeError);
    }
    
    return new Response(
      JSON.stringify({
        success: true,
        source: 'ai',
        originalPrice: aiPrice,
        confidence: aiConfidence,
        details: {
          make,
          model,
          variant,
          sourceDetails: 'AI estimated from market research',
        },
        aiReasoning,
      } as PriceLookupResponse),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Price lookup error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
