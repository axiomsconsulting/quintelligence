import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { DOMParser } from "https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ScrapedBusData {
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  currency: string | null;
  price: number | null;
  source_url: string;
  source: string;
}

function extractNumber(text: string | null | undefined): number | null {
  if (!text) return null;
  const cleaned = text.replace(/[^\d.,]/g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

function extractYear(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.match(/\b(19|20)\d{2}\b/);
  return match ? parseInt(match[0]) : null;
}

function extractMileage(text: string | null | undefined): number | null {
  if (!text) return null;
  const cleaned = text.replace(/[^\d]/g, '');
  const num = parseInt(cleaned);
  return isNaN(num) ? null : num;
}

function extractCurrency(text: string | null | undefined): string {
  if (!text) return 'EUR';
  if (text.includes('€') || text.toLowerCase().includes('eur')) return 'EUR';
  if (text.includes('$') || text.toLowerCase().includes('usd')) return 'USD';
  if (text.includes('£') || text.toLowerCase().includes('gbp')) return 'GBP';
  return 'EUR';
}

function querySelector(doc: ReturnType<DOMParser["parseFromString"]>, selector: string): string | null {
  try {
    return doc?.querySelector(selector)?.textContent?.trim() || null;
  } catch {
    return null;
  }
}

function parseAutoline(doc: ReturnType<DOMParser["parseFromString"]>, url: string): ScrapedBusData {
  console.log('Parsing Autoline page...');
  
  const title = querySelector(doc, 'h1') || querySelector(doc, '.offer-title') || '';
  
  let make = null;
  let model = null;
  const titleParts = title.split(/[\s,]+/);
  if (titleParts.length >= 2) {
    make = titleParts[0];
    model = titleParts.slice(1, 4).join(' ');
  }
  
  const yearText = querySelector(doc, '[data-field="year"]') || querySelector(doc, '.spec-year') || title;
  const year = extractYear(yearText);
  
  const mileageText = querySelector(doc, '[data-field="mileage"]') || 
                      querySelector(doc, '.spec-mileage') ||
                      querySelector(doc, '[class*="mileage"]') || '';
  const mileage = extractMileage(mileageText);
  
  const priceText = querySelector(doc, '.price') ||
                    querySelector(doc, '[class*="price"]') ||
                    querySelector(doc, '[data-field="price"]') || '';
  const price = extractNumber(priceText);
  const currency = extractCurrency(priceText);
  
  return { make, model, year, mileage, currency, price, source_url: url, source: 'autoline' };
}

function parseTruckscout24(doc: ReturnType<DOMParser["parseFromString"]>, url: string): ScrapedBusData {
  console.log('Parsing Truckscout24 page...');
  
  const title = querySelector(doc, 'h1') || querySelector(doc, '[class*="title"]') || '';
  
  let make = null;
  let model = null;
  const titleParts = title.split(/[\s,]+/);
  if (titleParts.length >= 2) {
    make = titleParts[0];
    model = titleParts.slice(1, 4).join(' ');
  }
  
  const yearText = querySelector(doc, '[class*="year"]') ||
                   querySelector(doc, '[class*="erstzulassung"]') ||
                   querySelector(doc, '[class*="registration"]') || title;
  const year = extractYear(yearText);
  
  const mileageText = querySelector(doc, '[class*="kilometer"]') ||
                      querySelector(doc, '[class*="mileage"]') || '';
  const mileage = extractMileage(mileageText);
  
  const priceText = querySelector(doc, '[class*="price"]') ||
                    querySelector(doc, '[class*="preis"]') || '';
  const price = extractNumber(priceText);
  const currency = extractCurrency(priceText);
  
  return { make, model, year, mileage, currency, price, source_url: url, source: 'truckscout24' };
}

function parseAgorastore(doc: ReturnType<DOMParser["parseFromString"]>, url: string): ScrapedBusData {
  console.log('Parsing Agorastore page...');
  
  const title = querySelector(doc, 'h1') || querySelector(doc, '[class*="title"]') || '';
  
  let make = null;
  let model = null;
  const titleParts = title.split(/[\s,]+/);
  if (titleParts.length >= 2) {
    make = titleParts[0];
    model = titleParts.slice(1, 4).join(' ');
  }
  
  const yearText = querySelector(doc, '[class*="year"]') || title;
  const year = extractYear(yearText);
  
  const mileageText = querySelector(doc, '[class*="mileage"]') ||
                      querySelector(doc, '[class*="km"]') || '';
  const mileage = extractMileage(mileageText);
  
  const bidText = querySelector(doc, '[class*="bid"]') ||
                  querySelector(doc, '[class*="current-price"]') ||
                  querySelector(doc, '[class*="starting"]') ||
                  querySelector(doc, '[class*="price"]') || '';
  const price = extractNumber(bidText);
  const currency = extractCurrency(bidText);
  
  return { make, model, year, mileage, currency, price, source_url: url, source: 'agorastore' };
}

function parseGeneric(doc: ReturnType<DOMParser["parseFromString"]>, url: string): ScrapedBusData {
  console.log('Parsing generic page...');
  
  const title = querySelector(doc, 'h1') || '';
  
  let make = null;
  let model = null;
  const titleParts = title.split(/[\s,]+/);
  if (titleParts.length >= 2) {
    make = titleParts[0];
    model = titleParts.slice(1, 4).join(' ');
  }
  
  const bodyText = doc?.body?.textContent || '';
  const year = extractYear(bodyText);
  
  const mileageMatch = bodyText.match(/(\d{1,3}[.,]?\d{3})\s*(km|miles?|mi)/i);
  const mileage = mileageMatch ? extractMileage(mileageMatch[1]) : null;
  
  const priceMatch = bodyText.match(/[€$£]\s*(\d{1,3}[.,]?\d{3})/);
  const price = priceMatch ? extractNumber(priceMatch[1]) : null;
  const currency = priceMatch ? extractCurrency(priceMatch[0]) : 'EUR';
  
  return { make, model, year, mileage, currency, price, source_url: url, source: 'generic' };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();
    
    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching URL:', url);
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      }
    });

    if (!response.ok) {
      console.error('Fetch failed:', response.status, response.statusText);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Failed to fetch page: ${response.status} ${response.statusText}`,
          anti_bot_detected: response.status === 403 || response.status === 429
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const html = await response.text();
    console.log('Received HTML length:', html.length);
    
    const lowerHtml = html.toLowerCase();
    // More specific anti-bot patterns to avoid false positives
    const antiBotPatterns = [
      'please verify you are a human',
      'are you a robot',
      'captcha-container',
      'g-recaptcha',
      'cf-turnstile',
      'access denied',
      'blocked your access',
      'bot detected'
    ];
    const isAntiBot = antiBotPatterns.some(pattern => lowerHtml.includes(pattern));
    
    if (isAntiBot) {
      console.warn('Anti-bot protection detected');
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Anti-bot protection detected. Manual data entry required.',
          anti_bot_detected: true
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');
    
    if (!doc) {
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to parse HTML' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const urlLower = url.toLowerCase();
    let data: ScrapedBusData;
    
    if (urlLower.includes('autoline')) {
      data = parseAutoline(doc, url);
    } else if (urlLower.includes('truckscout24') || urlLower.includes('truck-scout')) {
      data = parseTruckscout24(doc, url);
    } else if (urlLower.includes('agorastore')) {
      data = parseAgorastore(doc, url);
    } else {
      data = parseGeneric(doc, url);
    }

    console.log('Scraped data:', data);

    const hasData = data.make || data.model || data.year || data.mileage || data.price;
    
    if (!hasData) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Could not extract bus data from this page. The page structure may not be supported.',
          partial_data: data
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, data }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fetch-bus-data:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
