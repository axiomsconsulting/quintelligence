import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Per-site pagination URL patterns
interface SitePagination {
  type: 'query' | 'offset' | 'path';
  param: string;
  startAt: number;
  increment: number;
  itemsPerPage?: number;
}

// EU-focused bus auction sites with their bus listing URLs
const EU_BUS_SITES = [
  {
    id: 'fleequid',
    name: 'Fleequid',
    url: 'https://fleequid.com/en',
    busListingUrl: 'https://fleequid.com/en/auctions/bus?state[]=Expired',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'truckscout24',
    name: 'TruckScout24',
    url: 'https://www.truckscout24.com',
    busListingUrl: 'https://www.truckscout24.com/buses/used',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'autoline',
    name: 'Autoline',
    url: 'https://autoline.info',
    busListingUrl: 'https://autoline.info/-/buses--c65',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'p', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'bpi_auctions',
    name: 'BPI Auctions',
    url: 'https://www.bpiauctions.com',
    busListingUrl: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/?auction_status=closed',
    region: 'UK',
    isAuction: true,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'troostwijk',
    name: 'Troostwijk Auctions',
    url: 'https://www.troostwijkauctions.com',
    busListingUrl: 'https://www.troostwijkauctions.com/en/c/transport-logistics/group-transport/touringcars/7a8b1d65-fedc-46e4-8506-5debb7136c8f?status=closed',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'euro_auctions',
    name: 'Euro Auctions',
    url: 'https://www.euroauctions.com',
    busListingUrl: 'https://www.euroauctions.com/en/lot-search/commercial-vehicles/buses?status=sold',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'tradus',
    name: 'Tradus',
    url: 'https://www.tradus.com',
    busListingUrl: 'https://www.tradus.com/en/buses',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'belgian_bus_sales',
    name: 'Belgian Bus Sales',
    url: 'https://www.belgianbussales.com',
    busListingUrl: 'https://www.belgianbussales.com/en/vehicles',
    region: 'BE',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'rbauction',
    name: 'Ritchie Bros (RB Auction)',
    url: 'https://www.rbauction.eu',
    busListingUrl: 'https://www.rbauction.eu/search?listingStatuses=Sold&categories=buses&rbaLocationLevelOne=EUR',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true,
    pagination: { type: 'offset', param: 'skip', startAt: 0, increment: 20, itemsPerPage: 20 } as SitePagination,
  },
  {
    id: 'mascus',
    name: 'Mascus',
    url: 'https://www.mascus.com',
    busListingUrl: 'https://www.mascus.com/transportation/used-buses',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'bus_trader_uk',
    name: 'Bus & Coach Buyer',
    url: 'https://www.busandcoachbuyer.com',
    busListingUrl: 'https://www.busandcoachbuyer.com/buses-for-sale/',
    region: 'UK',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'klein_anzeigen',
    name: 'Kleinanzeigen (eBay DE)',
    url: 'https://www.kleinanzeigen.de',
    busListingUrl: 'https://www.kleinanzeigen.de/s-busse-reisebusse/anzeige:angebote/c228',
    region: 'DE',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'seite', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'mobile_de',
    name: 'Mobile.de',
    url: 'https://www.mobile.de',
    busListingUrl: 'https://suchen.mobile.de/fahrzeuge/search.html?dam=0&isSearchRequest=true&ms=;;;;&vc=Bus',
    region: 'DE',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'pageNumber', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'marktplaats',
    name: 'Marktplaats',
    url: 'https://www.marktplaats.nl',
    busListingUrl: 'https://www.marktplaats.nl/l/auto-s/bussen/',
    region: 'NL',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'currentPage', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'leboncoin',
    name: 'Leboncoin',
    url: 'https://www.leboncoin.fr',
    busListingUrl: 'https://www.leboncoin.fr/recherche?category=5&vehicle_type=bus',
    region: 'FR',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'subito',
    name: 'Subito',
    url: 'https://www.subito.it',
    busListingUrl: 'https://www.subito.it/annunci-italia/vendita/veicoli-commerciali/?qso=true&search=autobus',
    region: 'IT',
    isAuction: false,
    useScrapeFallback: true,
    pagination: { type: 'query', param: 'o', startAt: 1, increment: 1 } as SitePagination,
  },
];

interface ScrapeRequest {
  siteId?: string;
  customUrl?: string;
  maxPages?: number;
  jobId?: string;
  probeOnly?: boolean;
}

interface BusListing {
  title?: string;
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  mileage?: number;
  euro_norm?: string;
  engine_power_kw?: number;
  fuel_type?: string;
  seating_capacity?: number;
  asking_price?: number;
  currency?: string;
  country?: string;
  source_url?: string;
  condition_description?: string;
  is_auction?: boolean;
  image_url?: string;
}

// Build paginated URL based on site-specific pagination pattern
function buildPaginatedUrl(baseUrl: string, pagination: SitePagination, pageIndex: number): string {
  if (pagination.type === 'offset') {
    const offsetValue = pagination.startAt + (pageIndex * (pagination.itemsPerPage || pagination.increment));
    const url = new URL(baseUrl);
    url.searchParams.set(pagination.param, offsetValue.toString());
    return url.toString();
  }
  const value = pagination.startAt + (pageIndex * pagination.increment);
  const url = new URL(baseUrl);
  url.searchParams.set(pagination.param, value.toString());
  return url.toString();
}

// ─── AI-POWERED LISTING EXTRACTION ───────────────────────────
async function aiExtractListings(markdown: string, sourceSite: string): Promise<BusListing[]> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  if (!LOVABLE_API_KEY) {
    console.warn('LOVABLE_API_KEY not set, falling back to regex parser');
    return regexParseBusListings(markdown, sourceSite);
  }

  const truncated = markdown.length > 15000 ? markdown.substring(0, 15000) : markdown;

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: `You are a data extraction specialist. Extract ALL bus/coach/vehicle listings from the provided webpage markdown.

For each listing, extract these fields (use null if not found):
- make: manufacturer name (e.g. "Mercedes-Benz", "Volvo", "MAN", "Setra")
- model: model name (e.g. "Citaro G", "B12B", "Lion's Coach")
- year: registration year as integer (e.g. 2007). Parse from dates like "10/2007" → 2007
- mileage: in km as integer, strip commas/dots as thousand separators (e.g. "724,158 km" → 724158)
- euro_norm: Euro emission standard (e.g. "Euro 4", "Euro 5", "Euro 6")
- asking_price: final/closing price as integer in the listing currency, strip currency symbols (e.g. "€37,000" → 37000)
- currency: "EUR", "GBP", "USD" etc.
- engine_power_kw: power in kW as integer (convert HP to kW if needed: HP * 0.7457)
- seating_capacity: number of seats as integer
- source_url: the detail page URL if present in the markdown
- image_url: the listing image URL if present
- title: constructed from make + model + year
- condition_description: vehicle type/condition (e.g. "City", "Touristic", "Intercity")

IMPORTANT: 
- Extract EVERY listing on the page, not just a sample
- Listings are often in card/grid format with image links followed by specs
- Look for patterns like "[image](url) Make Model date mileage price"
- Parse mileage correctly: "724,158 km" = 724158, "583.054 km" = 583054
- Prices with dots as thousands: "37.000" = 37000
- Return valid JSON array only, no explanation`
          },
          {
            role: 'user',
            content: `Extract all vehicle listings from this ${sourceSite} webpage:\n\n${truncated}`
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'extract_listings',
              description: 'Return all extracted vehicle listings from the page',
              parameters: {
                type: 'object',
                properties: {
                  listings: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        make: { type: 'string', nullable: true },
                        model: { type: 'string', nullable: true },
                        year: { type: 'integer', nullable: true },
                        mileage: { type: 'integer', nullable: true },
                        euro_norm: { type: 'string', nullable: true },
                        asking_price: { type: 'integer', nullable: true },
                        currency: { type: 'string', nullable: true },
                        engine_power_kw: { type: 'integer', nullable: true },
                        seating_capacity: { type: 'integer', nullable: true },
                        source_url: { type: 'string', nullable: true },
                        image_url: { type: 'string', nullable: true },
                        title: { type: 'string', nullable: true },
                        condition_description: { type: 'string', nullable: true },
                      },
                      required: ['make', 'model']
                    }
                  },
                  total_found: { type: 'integer', description: 'Total number of listings extracted' }
                },
                required: ['listings', 'total_found'],
                additionalProperties: false,
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'extract_listings' } },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`AI extraction failed (${response.status}): ${errText}`);
      return regexParseBusListings(markdown, sourceSite);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      console.warn('AI returned no tool call, falling back to regex');
      return regexParseBusListings(markdown, sourceSite);
    }

    const result = JSON.parse(toolCall.function.arguments);
    const listings: BusListing[] = (result.listings || []).map((l: any) => ({
      make: l.make || undefined,
      model: l.model || undefined,
      year: l.year || undefined,
      mileage: l.mileage || undefined,
      euro_norm: l.euro_norm || undefined,
      asking_price: l.asking_price || undefined,
      currency: l.currency || 'EUR',
      engine_power_kw: l.engine_power_kw || undefined,
      seating_capacity: l.seating_capacity || undefined,
      source_url: l.source_url || undefined,
      image_url: l.image_url || undefined,
      title: l.title || [l.make, l.model, l.year].filter(Boolean).join(' '),
      condition_description: l.condition_description || undefined,
    }));

    console.log(`AI extracted ${listings.length} listings (reported total: ${result.total_found})`);
    return listings;
  } catch (error) {
    console.error('AI extraction error:', error);
    return regexParseBusListings(markdown, sourceSite);
  }
}

// ─── AI PAGE ANALYSIS — detect total listings and pagination ────
interface PageAnalysis {
  totalListings: number;
  itemsPerPage: number;
  totalPages: number;
  paginationParam?: string;
  paginationType?: string;
}

async function aiAnalyzePage(markdown: string, sourceSite: string, currentUrl: string): Promise<PageAnalysis | null> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  if (!LOVABLE_API_KEY) return null;

  const truncated = markdown.substring(0, 5000);

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          {
            role: 'system',
            content: `Analyze this webpage to determine pagination structure. Look for:
1. Total number of listings/vehicles/items mentioned (e.g. "827 visible vehicles", "Showing 1-20 of 500")
2. How many items appear per page (count the individual listing cards/rows)
3. Total number of pages (e.g. "Page 1 of 46", or calculate from total/perPage)
4. The URL parameter used for pagination (e.g. "page", "p", "offset")

Return your analysis as structured data.`
          },
          {
            role: 'user',
            content: `Analyze pagination for ${sourceSite} at URL: ${currentUrl}\n\nPage content:\n${truncated}`
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'report_pagination',
              description: 'Report the pagination analysis results',
              parameters: {
                type: 'object',
                properties: {
                  totalListings: { type: 'integer', description: 'Total number of listings/vehicles available across all pages' },
                  itemsPerPage: { type: 'integer', description: 'Number of items shown per page' },
                  totalPages: { type: 'integer', description: 'Total number of pages' },
                  paginationParam: { type: 'string', description: 'URL query parameter used for pagination (e.g. page, p, offset)' },
                },
                required: ['totalListings', 'itemsPerPage', 'totalPages'],
                additionalProperties: false,
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'report_pagination' } },
      }),
    });

    if (!response.ok) {
      await response.text();
      return null;
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) return null;

    const result = JSON.parse(toolCall.function.arguments);
    console.log(`AI page analysis: ${result.totalListings} total listings, ${result.itemsPerPage}/page, ${result.totalPages} pages`);

    return {
      totalListings: result.totalListings || 0,
      itemsPerPage: result.itemsPerPage || 18,
      totalPages: result.totalPages || 1,
      paginationParam: result.paginationParam,
    };
  } catch (error) {
    console.error('AI page analysis error:', error);
    return null;
  }
}

// ─── REGEX FALLBACK PARSER (original logic) ─────────────────────
function regexParseBusListings(markdown: string, sourceSite: string): BusListing[] {
  const listings: BusListing[] = [];
  
  const patterns = {
    price: /(?:€|EUR|£|GBP)\s*([\d,.']+)|(\d{1,3}(?:[.,]\d{3})*)\s*(?:€|EUR|£|GBP)/gi,
    year: /\b(19[9][0-9]|20[0-3][0-9])\b/g,
    mileage: /(\d{1,3}(?:[.,]\d{3})*)\s*(?:km|miles|mi)/gi,
    euroNorm: /(?:Euro|EURO|EEV)\s*([3-6]|VI|V|IV|III)/gi,
    power: /(\d{2,4})\s*(?:kW|KW|hp|HP|PS)/gi,
    seats: /(\d{1,3})\s*(?:seats|seater|places|Sitze|sièges)/gi,
    image: /!\[[^\]]*\]\((https?:\/\/[^\s)]+\.(?:jpg|jpeg|png|webp|gif)[^\s)]*)\)/gi,
    imageAlt: /(?:src|href)=["'](https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|webp)[^\s"']*)/gi,
  };

  const busManufacturers = [
    'Mercedes', 'Mercedes-Benz', 'MAN', 'Volvo', 'Scania', 'Iveco',
    'Setra', 'Van Hool', 'VanHool', 'Neoplan', 'Irizar', 'VDL',
    'Temsa', 'Otokar', 'King Long', 'Yutong', 'BYD', 'Solaris',
    'Alexander Dennis', 'Plaxton', 'Optare', 'Wright', 'Bova',
    'Irisbus', 'Heuliez', 'DAF', 'Dennis', 'Ayats', 'Caetano',
    'Beulas', 'Sunsundegui', 'Marcopolo'
  ];

  const blocks = markdown.split(/\n(?=#{1,3}\s|[-*]\s|\d+\.\s)/);
  
  for (const block of blocks) {
    if (block.length < 50) continue;
    
    const listing: BusListing = {};
    
    for (const mfr of busManufacturers) {
      const mfrRegex = new RegExp(`\\b${mfr}\\b`, 'i');
      if (mfrRegex.test(block)) {
        listing.make = mfr;
        const modelMatch = block.match(new RegExp(`${mfr}[\\s-]*(\\w+(?:\\s+\\w+)?)`, 'i'));
        if (modelMatch) listing.model = modelMatch[1]?.trim();
        break;
      }
    }
    
    const yearMatches = block.match(patterns.year);
    if (yearMatches) {
      const years = yearMatches.map(y => parseInt(y)).filter(y => y >= 1990 && y <= 2030);
      if (years.length > 0) listing.year = Math.max(...years);
    }
    
    const priceMatch = block.match(patterns.price);
    if (priceMatch) {
      const priceStr = priceMatch[0].replace(/[^\d]/g, '');
      const price = parseInt(priceStr);
      if (price > 1000 && price < 1000000) {
        listing.asking_price = price;
        listing.currency = priceMatch[0].includes('£') || priceMatch[0].includes('GBP') ? 'GBP' : 'EUR';
      }
    }
    
    const mileageMatch = block.match(patterns.mileage);
    if (mileageMatch) {
      const mileageStr = mileageMatch[0].replace(/[^\d]/g, '');
      const mileage = parseInt(mileageStr);
      if (mileage > 0 && mileage < 2000000) listing.mileage = mileage;
    }
    
    const euroMatch = block.match(patterns.euroNorm);
    if (euroMatch) listing.euro_norm = euroMatch[0].toUpperCase().replace(/\s+/g, ' ');
    
    const powerMatch = block.match(patterns.power);
    if (powerMatch) {
      const powerStr = powerMatch[0].replace(/[^\d]/g, '');
      const power = parseInt(powerStr);
      if (powerMatch[0].toLowerCase().includes('hp') || powerMatch[0].toLowerCase().includes('ps')) {
        listing.engine_power_kw = Math.round(power * 0.7457);
      } else {
        listing.engine_power_kw = power;
      }
    }
    
    const seatsMatch = block.match(patterns.seats);
    if (seatsMatch) {
      const seats = parseInt(seatsMatch[0].replace(/[^\d]/g, ''));
      if (seats > 0 && seats < 100) listing.seating_capacity = seats;
    }
    
    const imageMatch = block.match(patterns.image);
    if (imageMatch) {
      const urlMatch = imageMatch[0].match(/\((https?:\/\/[^\s)]+)\)/);
      if (urlMatch) listing.image_url = urlMatch[1];
    }
    if (!listing.image_url) {
      const altMatch = block.match(patterns.imageAlt);
      if (altMatch) {
        const srcMatch = altMatch[0].match(/(https?:\/\/[^\s"']+)/);
        if (srcMatch) listing.image_url = srcMatch[1];
      }
    }

    if (listing.make || listing.year) {
      listing.title = [listing.make, listing.model, listing.year].filter(Boolean).join(' ');
    }
    
    if (listing.make || (listing.year && listing.asking_price)) {
      listings.push(listing);
    }
  }
  
  return listings;
}

function calculateQualityScore(listing: BusListing): number {
  let score = 0;
  if (listing.make) score += 20;
  if (listing.model) score += 15;
  if (listing.year) score += 20;
  if (listing.mileage) score += 15;
  if (listing.asking_price) score += 20;
  if (listing.euro_norm) score += 5;
  if (listing.seating_capacity) score += 5;
  return score;
}

// Save a single page's listings immediately to DB — returns count saved
async function savePageListings(
  supabase: any,
  listings: BusListing[],
  siteName: string,
  isAuction: boolean,
  region: string,
  targetUrl: string,
): Promise<number> {
  const uniqueListings = new Map<string, BusListing>();
  for (const listing of listings) {
    const key = listing.source_url || `${listing.title}-${listing.year}-${listing.asking_price}`;
    if (!uniqueListings.has(key)) uniqueListings.set(key, listing);
  }

  const listingsToInsert = Array.from(uniqueListings.values())
    .filter(l => calculateQualityScore(l) >= 35)
    .map(l => ({
      source_site: siteName,
      source_url: l.source_url || targetUrl,
      title: l.title,
      make: l.make,
      model: l.model,
      variant: l.variant,
      year: l.year,
      mileage: l.mileage,
      euro_norm: l.euro_norm,
      engine_power_kw: l.engine_power_kw,
      fuel_type: l.fuel_type,
      seating_capacity: l.seating_capacity,
      asking_price: l.asking_price,
      currency: l.currency || 'EUR',
      price_eur: l.currency === 'GBP' ? (l.asking_price || 0) * 1.17 : l.asking_price,
      is_auction: l.is_auction ?? isAuction,
      country: l.country || region,
      condition_description: l.condition_description,
      data_quality_score: calculateQualityScore(l),
      image_url: l.image_url || null,
      raw_data: l,
    }));

  let insertedCount = 0;
  if (listingsToInsert.length > 0) {
    for (let i = 0; i < listingsToInsert.length; i += 50) {
      const batch = listingsToInsert.slice(i, i + 50);
      const { data: inserted, error: insertError } = await supabase
        .from('scraped_comparables')
        .insert(batch)
        .select();
      if (insertError) {
        console.error('Insert error:', insertError);
      } else {
        insertedCount += inserted?.length || 0;
      }
    }
  }

  return insertedCount;
}

// Check if job has been cancelled
async function isJobCancelled(supabase: any, jobId: string): Promise<boolean> {
  const { data } = await supabase
    .from('scrape_jobs')
    .select('status')
    .eq('id', jobId)
    .single();
  return data?.status === 'cancelled';
}

// Scrape a single page with retry on timeout
async function scrapeSinglePage(
  firecrawlApiKey: string,
  targetUrl: string,
  waitFor: number = 5000,
  retries: number = 1,
): Promise<{ markdown: string; sourceURL: string } | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    console.log(`Scraping page${attempt > 0 ? ` (retry ${attempt})` : ''}: ${targetUrl}`);
    
    try {
      const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${firecrawlApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: targetUrl,
          formats: ['markdown'],
          onlyMainContent: true,
          waitFor: attempt > 0 ? waitFor + 3000 : waitFor, // increase wait on retry
          timeout: 30000, // 30s timeout
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        const errorCode = data.code || data.error || '';
        if (typeof errorCode === 'string' && errorCode.includes('TIMEOUT') && attempt < retries) {
          console.warn(`Scrape timeout for ${targetUrl}, retrying...`);
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
        console.error('Firecrawl scrape error:', data);
        return null;
      }

      const markdown = data.data?.markdown || data.markdown || '';
      const sourceURL = data.data?.metadata?.sourceURL || targetUrl;
      console.log(`Scrape returned ${markdown.length} chars of markdown`);
      return { markdown, sourceURL };
    } catch (error) {
      console.error(`Scrape network error for ${targetUrl}:`, error);
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }
      return null;
    }
  }
  return null;
}

// ─── AI-ENHANCED SCRAPE WITH PER-PAGE SAVE ──────────────────────
async function aiScrapeWithPagination(
  firecrawlApiKey: string,
  targetUrl: string,
  siteName: string,
  isAuction: boolean,
  region: string,
  pagination: SitePagination,
  maxPages: number,
  supabase: any,
  jobId: string | undefined,
): Promise<{ totalItemsFound: number; totalItemsSaved: number; pagesScraped: number }> {
  let totalItemsFound = 0;
  let totalItemsSaved = 0;
  let pagesScraped = 0;
  let consecutiveEmpty = 0;
  let detectedTotalPages: number | null = null;

  // Step 1: Scrape first page and analyze structure
  console.log(`[AI Scraper] Starting with page 1: ${targetUrl}`);
  const firstPage = await scrapeSinglePage(firecrawlApiKey, targetUrl, 6000, 2);
  
  if (!firstPage || firstPage.markdown.length < 100) {
    console.log('[AI Scraper] First page returned insufficient content');
    return { totalItemsFound: 0, totalItemsSaved: 0, pagesScraped: 0 };
  }

  // Analyze page structure
  const pageAnalysis = await aiAnalyzePage(firstPage.markdown, siteName, targetUrl);
  if (pageAnalysis) {
    detectedTotalPages = pageAnalysis.totalPages;
    console.log(`[AI Scraper] Detected ${pageAnalysis.totalListings} total listings across ${pageAnalysis.totalPages} pages (${pageAnalysis.itemsPerPage}/page)`);
    
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        error_message: `Detected ${pageAnalysis.totalListings} listings across ${pageAnalysis.totalPages} pages`,
      }).eq('id', jobId);
    }
  }

  // Extract + save first page immediately
  const firstPageListings = await aiExtractListings(firstPage.markdown, siteName);
  firstPageListings.forEach(l => {
    l.source_url = l.source_url || firstPage.sourceURL;
    l.is_auction = isAuction;
    l.country = region;
  });
  
  const firstPageSaved = await savePageListings(supabase, firstPageListings, siteName, isAuction, region, targetUrl);
  totalItemsFound += firstPageListings.length;
  totalItemsSaved += firstPageSaved;
  pagesScraped = 1;

  console.log(`[AI Scraper] Page 1: extracted ${firstPageListings.length}, saved ${firstPageSaved} to DB`);

  // Correct detected total pages using actual items-per-page from extraction
  const actualPerPage = firstPageListings.length || pageAnalysis?.itemsPerPage || 18;
  if (pageAnalysis && actualPerPage > 0) {
    const correctedPages = Math.ceil(pageAnalysis.totalListings / actualPerPage);
    if (correctedPages !== detectedTotalPages) {
      console.log(`[AI Scraper] Corrected total pages: ${detectedTotalPages} → ${correctedPages} (${actualPerPage} items/page)`);
      detectedTotalPages = correctedPages;
      // Update the detection banner with corrected info
      if (jobId) {
        await supabase.from('scrape_jobs').update({
          error_message: `Detected ${pageAnalysis.totalListings} listings across ${correctedPages} pages`,
        }).eq('id', jobId);
      }
    }
  }

  // Update job with first page results
  if (jobId) {
    await supabase.from('scrape_jobs').update({
      pages_scraped: pagesScraped,
      items_found: totalItemsFound,
      items_saved: totalItemsSaved,
    }).eq('id', jobId);
  }

  // Determine how many pages to scrape
  const pagesToScrape = maxPages === 0
    ? Math.min(detectedTotalPages || 500, 500)
    : Math.min(maxPages, detectedTotalPages || maxPages, 500);

  console.log(`[AI Scraper] Will scrape ${pagesToScrape} pages total`);

  // Step 2: Loop through remaining pages — crawl/extract/save per page
  for (let pageIndex = 1; pageIndex < pagesToScrape; pageIndex++) {
    // Check cancellation
    if (jobId && await isJobCancelled(supabase, jobId)) {
      console.log('[AI Scraper] Job cancelled by user');
      break;
    }

    const pageUrl = buildPaginatedUrl(targetUrl, pagination, pageIndex);
    console.log(`[AI Scraper] Scraping page ${pageIndex + 1}/${pagesToScrape}: ${pageUrl}`);

    const result = await scrapeSinglePage(firecrawlApiKey, pageUrl, 5000, 1);
    if (!result || result.markdown.length < 100) {
      console.log(`[AI Scraper] Page ${pageIndex + 1} returned insufficient content`);
      consecutiveEmpty++;
      if (consecutiveEmpty >= 3) {
        console.log('[AI Scraper] 3 consecutive empty pages, stopping');
        break;
      }
      // Still count the page attempt
      pagesScraped++;
      if (jobId) {
        await supabase.from('scrape_jobs').update({ pages_scraped: pagesScraped }).eq('id', jobId);
      }
      continue;
    }
    consecutiveEmpty = 0;

    // Extract listings with AI
    const listings = await aiExtractListings(result.markdown, siteName);
    listings.forEach(l => {
      l.source_url = l.source_url || result.sourceURL;
      l.is_auction = isAuction;
      l.country = region;
    });

    // Save THIS page's listings to DB immediately
    const pageSaved = await savePageListings(supabase, listings, siteName, isAuction, region, targetUrl);
    totalItemsFound += listings.length;
    totalItemsSaved += pageSaved;
    pagesScraped++;

    console.log(`[AI Scraper] Page ${pageIndex + 1}: extracted ${listings.length}, saved ${pageSaved} (cumulative: ${totalItemsFound} found, ${totalItemsSaved} saved)`);

    // Update job progress with items_saved in real-time
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        pages_scraped: pagesScraped,
        items_found: totalItemsFound,
        items_saved: totalItemsSaved,
      }).eq('id', jobId);
    }

    // Rate limit between pages
    if (pageIndex < pagesToScrape - 1) {
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  return { totalItemsFound, totalItemsSaved, pagesScraped };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY') || Deno.env.get('FIRECRAWL_API_KEY_1');
    if (!firecrawlApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl connector not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { siteId, customUrl, maxPages = 10, jobId, probeOnly = false }: ScrapeRequest = await req.json();

    // Find the site config
    let targetUrl: string;
    let siteName: string;
    let isAuction = false;
    let region = 'EU';
    let pagination: SitePagination = { type: 'query', param: 'page', startAt: 1, increment: 1 };

    if (customUrl) {
      targetUrl = customUrl;
      siteName = new URL(customUrl).hostname;
    } else if (siteId) {
      const site = EU_BUS_SITES.find(s => s.id === siteId);
      if (!site) {
        return new Response(
          JSON.stringify({ success: false, error: `Unknown site: ${siteId}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      targetUrl = site.busListingUrl;
      siteName = site.name;
      isAuction = site.isAuction;
      region = site.region;
      pagination = site.pagination;
    } else {
      return new Response(
        JSON.stringify({ success: false, error: 'Either siteId or customUrl is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[AI Scraper] Starting ${probeOnly ? 'probe' : 'scrape'} of ${siteName} (${targetUrl}), max ${maxPages} pages`);

    // ─── PROBE-ONLY MODE ────────────────────────────────────
    if (probeOnly) {
      const firstPage = await scrapeSinglePage(firecrawlApiKey, targetUrl, 6000, 2);
      if (!firstPage || firstPage.markdown.length < 100) {
        return new Response(
          JSON.stringify({ success: true, probeResult: { totalListings: 0, totalPages: 0, itemsPerPage: 0 } }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      // Get AI page analysis for total listings count
      const pageAnalysis = await aiAnalyzePage(firstPage.markdown, siteName, targetUrl);
      // Also extract actual listings to get real items-per-page
      const actualListings = await aiExtractListings(firstPage.markdown, siteName);
      const actualPerPage = actualListings.length || pageAnalysis?.itemsPerPage || 18;
      const totalListings = pageAnalysis?.totalListings || 0;
      const correctedTotalPages = totalListings > 0 ? Math.ceil(totalListings / actualPerPage) : 0;
      
      console.log(`[AI Scraper] Probe corrected: ${actualPerPage} actual items/page → ${correctedTotalPages} total pages (was ${pageAnalysis?.totalPages})`);
      
      return new Response(
        JSON.stringify({
          success: true,
          probeResult: {
            totalListings,
            totalPages: correctedTotalPages,
            itemsPerPage: actualPerPage,
          },
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update job status
    if (jobId) {
      await supabase
        .from('scrape_jobs')
        .update({ status: 'running', started_at: new Date().toISOString() })
        .eq('id', jobId);
    }

    // Run scrape with per-page saving
    const { totalItemsFound, totalItemsSaved, pagesScraped } = await aiScrapeWithPagination(
      firecrawlApiKey, targetUrl, siteName, isAuction, region,
      pagination, maxPages, supabase, jobId,
    );

    // Check cancellation
    if (jobId && await isJobCancelled(supabase, jobId)) {
      console.log('[AI Scraper] Job was cancelled');
      return new Response(
        JSON.stringify({ success: true, pagesScraped, itemsFound: totalItemsFound, itemsSaved: totalItemsSaved, site: siteName, cancelled: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[AI Scraper] Complete: ${totalItemsSaved} listings saved from ${pagesScraped} pages`);

    // Final job update
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        status: 'completed',
        pages_scraped: pagesScraped,
        items_found: totalItemsFound,
        items_saved: totalItemsSaved,
        error_message: null,
        completed_at: new Date().toISOString(),
      }).eq('id', jobId);

      // Log usage
      await supabase.from('firecrawl_usage').insert({
        pages_scraped: pagesScraped,
        job_id: jobId,
        source_site: siteName,
      });
    }

    return new Response(
      JSON.stringify({ success: true, pagesScraped, itemsFound: totalItemsFound, itemsSaved: totalItemsSaved, site: siteName }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[AI Scraper] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    if (errorMessage === 'Job cancelled by user') {
      return new Response(
        JSON.stringify({ success: true, cancelled: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    try {
      const body = await req.clone().json().catch(() => ({}));
      if (body.jobId) {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const sb = createClient(supabaseUrl, supabaseServiceKey);
        await sb.from('scrape_jobs').update({
          status: 'failed',
          error_message: errorMessage,
          completed_at: new Date().toISOString(),
        }).eq('id', body.jobId);
      }
    } catch (_) { /* best-effort */ }

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
