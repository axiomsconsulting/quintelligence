import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/**
 * Phase 1: Try to find a real photo via Firecrawl web search.
 * Returns image bytes + format if found, or null to fall through to AI.
 */
async function searchWebImage(
  make: string,
  model: string,
  year?: number
): Promise<{ bytes: Uint8Array; format: string; sourceUrl: string } | null> {
  const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
  if (!FIRECRAWL_API_KEY) {
    console.log('FIRECRAWL_API_KEY not set, skipping web search');
    return null;
  }

  const yearStr = year ? `${year} ` : '';
  const query = `${yearStr}${make} ${model} bus coach exterior photo`;
  console.log(`Web image search: "${query}"`);

  try {
    const searchRes = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        limit: 5,
        scrapeOptions: { formats: ['markdown', 'links'] },
      }),
    });

    if (!searchRes.ok) {
      console.log(`Firecrawl search failed [${searchRes.status}]`);
      return null;
    }

    const searchData = await searchRes.json();
    const results = searchData.data || searchData.results || [];

    // Collect candidate image URLs from search results
    const imageExtensions = /\.(jpg|jpeg|png|webp)(\?.*)?$/i;
    const candidateUrls: string[] = [];

    for (const result of results) {
      // Check the result URL itself
      if (result.url && imageExtensions.test(result.url)) {
        candidateUrls.push(result.url);
      }
      // Check links array if present
      if (Array.isArray(result.links)) {
        for (const link of result.links) {
          if (typeof link === 'string' && imageExtensions.test(link)) {
            candidateUrls.push(link);
          }
        }
      }
      // Extract image URLs from markdown content
      if (result.markdown) {
        const mdImages = result.markdown.matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+\.(jpg|jpeg|png|webp)[^\s)]*)\)/gi);
        for (const match of mdImages) {
          candidateUrls.push(match[1]);
        }
      }
    }

    console.log(`Found ${candidateUrls.length} candidate image URLs`);

    // Try to download the first valid image
    for (const url of candidateUrls.slice(0, 5)) {
      try {
        const imgRes = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          redirect: 'follow',
        });

        if (!imgRes.ok) continue;

        const contentType = imgRes.headers.get('content-type') || '';
        if (!contentType.startsWith('image/')) continue;

        const contentLength = parseInt(imgRes.headers.get('content-length') || '0', 10);
        // Skip tiny images (likely icons/placeholders) and huge ones
        if (contentLength > 0 && (contentLength < 5000 || contentLength > 10_000_000)) continue;

        const bytes = new Uint8Array(await imgRes.arrayBuffer());
        // Double-check size after download
        if (bytes.length < 5000 || bytes.length > 10_000_000) continue;

        const format = contentType.includes('png') ? 'png'
          : contentType.includes('webp') ? 'webp'
          : 'jpeg';

        console.log(`Downloaded web image from ${url} (${bytes.length} bytes)`);
        return { bytes, format, sourceUrl: url };
      } catch (e) {
        console.log(`Failed to fetch candidate ${url}:`, e);
        continue;
      }
    }

    console.log('No suitable web image found');
    return null;
  } catch (err) {
    console.error('Web image search error:', err);
    return null;
  }
}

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

      if (existing?.image_url && !existing.image_url.includes('/stock/')) {
        return new Response(
          JSON.stringify({ success: true, imageUrl: existing.image_url, skipped: true, reason: 'real_image_exists' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // ── Phase 1: Web Search ──
    const webImage = await searchWebImage(make, model, year);

    if (webImage) {
      const fileId = valuation_id || crypto.randomUUID();
      const ext = webImage.format === 'jpeg' ? 'jpg' : webImage.format;
      const filePath = `stock/${fileId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('valuation-images')
        .upload(filePath, webImage.bytes, {
          contentType: `image/${webImage.format}`,
          upsert: true,
        });

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('valuation-images')
          .getPublicUrl(filePath);

        if (valuation_id) {
          await supabase
            .from('valuation_logs')
            .update({ image_url: publicUrl })
            .eq('id', valuation_id);
        }

        console.log(`Web search image stored: ${filePath}`);
        return new Response(
          JSON.stringify({ success: true, imageUrl: publicUrl, isStock: true, source: 'web_search' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      console.error('Web image upload failed:', uploadError);
      // Fall through to AI
    }

    // ── Phase 2: AI Generation Fallback ──
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const yearStr = year ? `${year} ` : '';
    const prompt = `Professional catalog photograph of a ${yearStr}${make} ${model} commercial bus or coach. Exterior three-quarter front view, parked on clean asphalt, bright daylight, sharp focus, no text or watermarks. Ultra high resolution.`;

    console.log(`AI generating stock image for ${yearStr}${make} ${model}`);

    let aiResponse: Response | null = null;
    let lastError = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3-pro-image-preview',
            messages: [{ role: 'user', content: prompt }],
            modalities: ['image', 'text'],
          }),
        });

        if (aiResponse.ok) break;

        const errText = await aiResponse.text();
        lastError = `AI gateway error [${aiResponse.status}]: ${errText.substring(0, 200)}`;

        if (aiResponse.status === 429) {
          return new Response(
            JSON.stringify({ success: false, error: 'Rate limit exceeded. Please try again shortly.' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (aiResponse.status === 402) {
          return new Response(
            JSON.stringify({ success: false, error: 'AI credits exhausted.' }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (attempt === 0 && [500, 502, 503].includes(aiResponse.status)) {
          console.log(`Retrying after ${aiResponse.status}...`);
          await new Promise(r => setTimeout(r, 2000));
          aiResponse = null;
          continue;
        }

        throw new Error(lastError);
      } catch (fetchErr) {
        if (attempt === 0) {
          console.log('Fetch error, retrying...', fetchErr);
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
        throw fetchErr;
      }
    }

    if (!aiResponse || !aiResponse.ok) {
      throw new Error(lastError || 'AI gateway unavailable after retries');
    }

    const aiData = await aiResponse.json();
    const imageDataUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageDataUrl) {
      throw new Error('No image returned from AI model');
    }

    const base64Match = imageDataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('Invalid image data format');
    }

    const imageFormat = base64Match[1];
    const base64Data = base64Match[2];

    const binaryStr = atob(base64Data);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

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

    if (valuation_id) {
      const { error: updateError } = await supabase
        .from('valuation_logs')
        .update({ image_url: publicUrl })
        .eq('id', valuation_id);

      if (updateError) {
        console.error('Failed to update valuation_logs:', updateError);
      }
    }

    console.log(`AI stock image generated and stored: ${filePath}`);

    return new Response(
      JSON.stringify({ success: true, imageUrl: publicUrl, isStock: true, source: 'ai_generated' }),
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
