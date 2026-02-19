const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { make, model, year, mileage, euroNorm, conditionRating, kw, height, serviceHistory, scrapFlg, toBeScrapped } = await req.json();

    if (!make || !model || !year) {
      return new Response(
        JSON.stringify({ success: false, error: 'Make, model, and year are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'AI service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const currentYear = new Date().getFullYear();
    const age = currentYear - year;

    const prompt = `You are a European commercial vehicle valuation expert specializing in buses and coaches.

Estimate the CURRENT MARKET VALUE (what this vehicle would sell for TODAY at auction) for:

Vehicle: ${year} ${make} ${model}
Age: ${age} years
Mileage: ${mileage ? mileage.toLocaleString() + ' km' : 'Unknown'}
Euro Standard: ${euroNorm || 'Unknown'}
${kw ? `Power: ${kw} kW (${Math.round(kw * 1.34)} HP)` : ''}
${height ? `Height: ${height}m` : ''}
Condition Rating: ${conditionRating || 7}/10
Service History: ${serviceHistory || 'partial'}
${scrapFlg ? 'NOTE: This vehicle is flagged for SCRAP - use scrap liquidation value (€800-€1,500)' : ''}
${toBeScrapped ? 'NOTE: This vehicle is legally required to be scrapped - apply significant discount' : ''}

IMPORTANT CONTEXT FOR PRICING:
- This is about CURRENT AUCTION/RESALE value, NOT original manufacturer price
- Euro 6 buses retain significantly more value than Euro 5 (city access regulations)
- A 2013 Mercedes-Benz Citaro Euro 6 with ~930k km typically sells for €15,000-€30,000 at European auctions
- City buses (Citaro, Lion's City) have different pricing than touring coaches (Tourismo, Setra)
- High mileage (>500k km) is common for commercial buses and doesn't devalue as sharply as passenger cars
- Key European auction platforms: Fleequid, Ritchie Bros, Euro Auctions, Troostwijk

Respond with ONLY a JSON object with these exact fields:
{
  "estimatedPrice": <number in EUR>,
  "confidence": <number 0-1>,
  "reasoning": "<one paragraph explaining the estimate>",
  "priceRange": { "low": <number>, "high": <number> },
  "marketContext": "<brief market trend note>"
}`;

    const models = ['google/gemini-3-flash-preview', 'google/gemini-2.5-flash', 'openai/gpt-5-mini'];
    let response: Response | null = null;

    for (const aiModel of models) {
      try {
        response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: aiModel,
            messages: [
              { role: 'system', content: 'You are a valuation expert. Respond only with valid JSON. No markdown formatting.' },
              { role: 'user', content: prompt },
            ],
            temperature: 0.3,
          }),
        });
        if (response.ok) {
          console.log(`AI model ${aiModel} succeeded`);
          break;
        }
        const errBody = await response.text();
        console.error(`AI model ${aiModel} failed: ${response.status} - ${errBody}`);
        response = null;
      } catch (err) {
        console.error(`AI model ${aiModel} error:`, err);
        response = null;
      }
    }

    // Local fallback when all AI models are unavailable
    if (!response || !response.ok) {
      console.log('All AI models unavailable, using local MSRP depreciation fallback');
      const basePrices: Record<string, number> = {
        'citaro': 280000, 'lion\'s city': 290000, 'tourismo': 320000,
        'setra': 350000, 'irizar': 340000, 'neoplan': 310000,
        'crossway': 260000, 'intouro': 270000, 'conecto': 250000,
      };
      const modelLower = model.toLowerCase();
      let msrp = 280000;
      for (const [key, val] of Object.entries(basePrices)) {
        if (modelLower.includes(key)) { msrp = val; break; }
      }
      const depreciationRate = 0.08;
      const mileageFactor = mileage ? Math.max(0.3, 1.0 - 0.35 * Math.pow(mileage / 500000, 0.6)) : 0.7;
      const condFactor = conditionRating ? (0.85 + (conditionRating / 10) * 0.30) : 1.0;
      const ageDepreciation = Math.pow(1 - depreciationRate, age);
      let estimated = msrp * ageDepreciation * mileageFactor * condFactor;
      if (scrapFlg) estimated = Math.min(estimated, 1500);
      estimated = Math.max(estimated, 5000);
      estimated = Math.round(estimated / 100) * 100;

      return new Response(
        JSON.stringify({
          success: true,
          estimatedPrice: estimated,
          confidence: 0.45,
          reasoning: 'Estimated using local MSRP depreciation model (AI gateway temporarily unavailable).',
          priceRange: { low: Math.round(estimated * 0.8), high: Math.round(estimated * 1.2) },
          marketContext: 'Fallback estimate — re-run valuation later for AI-enhanced accuracy.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }


    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;
    
    if (!content) {
      return new Response(
        JSON.stringify({ success: false, error: 'Empty AI response' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse JSON from response (handle potential markdown wrapping)
    let parsed;
    try {
      const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error('Failed to parse AI response:', content);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to parse AI estimate' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate the estimated price
    const estimatedPrice = Number(parsed.estimatedPrice);
    if (!estimatedPrice || estimatedPrice < 500) {
      return new Response(
        JSON.stringify({ success: false, error: 'AI returned invalid price estimate' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        estimatedPrice,
        confidence: Math.min(0.85, Number(parsed.confidence) || 0.6),
        reasoning: parsed.reasoning || 'AI market estimate based on European bus market data.',
        priceRange: parsed.priceRange,
        marketContext: parsed.marketContext,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('AI market estimate error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
