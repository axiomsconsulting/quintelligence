import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { make, model, year, valuation_id } = await req.json();

    if (!make || !model) {
      return new Response(
        JSON.stringify({ success: false, error: 'make and model are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // If valuation_id provided, check if a real image already exists
    if (valuation_id) {
      const { data: existing } = await supabase
        .from('valuation_logs')
        .select('image_url')
        .eq('id', valuation_id)
        .maybeSingle();

      // If a real (non-stock) image exists, skip
      if (existing?.image_url && !existing.image_url.includes('/stock/')) {
        return new Response(
          JSON.stringify({ success: true, imageUrl: existing.image_url, skipped: true, reason: 'real_image_exists' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const yearStr = year ? `${year} ` : '';
    const prompt = `Professional catalog photograph of a ${yearStr}${make} ${model} commercial bus or coach. Exterior three-quarter front view, parked on clean asphalt, bright daylight, sharp focus, no text or watermarks. Ultra high resolution.`;

    console.log(`Generating stock image for ${yearStr}${make} ${model}`);

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-image',
        messages: [{ role: 'user', content: prompt }],
        modalities: ['image', 'text'],
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      throw new Error(`AI gateway error [${aiResponse.status}]: ${errText}`);
    }

    const aiData = await aiResponse.json();
    const imageDataUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageDataUrl) {
      throw new Error('No image returned from AI model');
    }

    // Extract base64 and convert to binary
    const base64Match = imageDataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('Invalid image data format');
    }

    const imageFormat = base64Match[1]; // png, jpeg, etc.
    const base64Data = base64Match[2];

    // Decode base64 to Uint8Array
    const binaryStr = atob(base64Data);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    // Upload to storage under stock/ prefix
    const fileId = valuation_id || crypto.randomUUID();
    const filePath = `stock/${fileId}.${imageFormat === 'jpeg' ? 'jpg' : imageFormat}`;

    const { error: uploadError } = await supabase.storage
      .from('valuation-images')
      .upload(filePath, bytes, {
        contentType: `image/${imageFormat}`,
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { data: { publicUrl } } = supabase.storage
      .from('valuation-images')
      .getPublicUrl(filePath);

    // Update valuation_logs if valuation_id provided
    if (valuation_id) {
      const { error: updateError } = await supabase
        .from('valuation_logs')
        .update({ image_url: publicUrl })
        .eq('id', valuation_id);

      if (updateError) {
        console.error('Failed to update valuation_logs:', updateError);
      }
    }

    console.log(`Stock image generated and stored: ${filePath}`);

    return new Response(
      JSON.stringify({ success: true, imageUrl: publicUrl, isStock: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating stock image:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
