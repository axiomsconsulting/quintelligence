import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Per-site pagination URL patterns
interface SitePagination {
  type: 'query' | 'offset' | 'path';
  param: string;        // query param name or path segment
  startAt: number;       // first page/offset value
  increment: number;     // how much to increment per page
  itemsPerPage?: number; // for offset-based pagination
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
    useScrapeFallback: false,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'truckscout24',
    name: 'TruckScout24',
    url: 'https://www.truckscout24.com',
    busListingUrl: 'https://www.truckscout24.com/buses/used',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: false,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'autoline',
    name: 'Autoline',
    url: 'https://autoline.info',
    busListingUrl: 'https://autoline.info/-/buses--c65',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: false,
    pagination: { type: 'query', param: 'p', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'bpi_auctions',
    name: 'BPI Auctions',
    url: 'https://www.bpiauctions.com',
    busListingUrl: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/?auction_status=closed',
    region: 'UK',
    isAuction: true,
    useScrapeFallback: false,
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
    useScrapeFallback: false,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'belgian_bus_sales',
    name: 'Belgian Bus Sales',
    url: 'https://www.belgianbussales.com',
    busListingUrl: 'https://www.belgianbussales.com/en/vehicles',
    region: 'BE',
    isAuction: false,
    useScrapeFallback: false,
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
    useScrapeFallback: false,
    pagination: { type: 'query', param: 'page', startAt: 1, increment: 1 } as SitePagination,
  },
  {
    id: 'bus_trader_uk',
    name: 'Bus & Coach Buyer',
    url: 'https://www.busandcoachbuyer.com',
    busListingUrl: 'https://www.busandcoachbuyer.com/buses-for-sale/',
    region: 'UK',
    isAuction: false,
    useScrapeFallback: false,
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
  const value = pagination.startAt + (pageIndex * pagination.increment);
  
  if (pagination.type === 'offset') {
    const offsetValue = pagination.startAt + (pageIndex * (pagination.itemsPerPage || pagination.increment));
    const url = new URL(baseUrl);
    url.searchParams.set(pagination.param, offsetValue.toString());
    return url.toString();
  }

  // Query-based pagination
  const url = new URL(baseUrl);
  url.searchParams.set(pagination.param, value.toString());
  return url.toString();
}

// Parse bus data from markdown content
function parseBusListings(markdown: string, sourceSite: string): BusListing[] {
  const listings: BusListing[] = [];
  
  const patterns = {
    price: /(?:€|EUR|£|GBP)\s*([\d,.']+)|(\d{1,3}(?:[.,]\d{3})*)\s*(?:€|EUR|£|GBP)/gi,
    year: /\b(19[9][0-9]|20[0-3][0-9])\b/g,
    mileage: /(\d{1,3}(?:[.,]\d{3})*)\s*(?:km|miles|mi)/gi,
    euroNorm: /(?:Euro|EURO|EEV)\s*([3-6]|VI|V|IV|III)/gi,
    power: /(\d{2,4})\s*(?:kW|KW|hp|HP|PS)/gi,
    seats: /(\d{1,3})\s*(?:seats|seater|places|Sitze|sièges)/gi,
    image: /!\[[^\]]*\]\((https?:\/\/[^\s)]+\.(?:jpg|jpeg|png|webp|gif)[^\s)]*)\)/gi,
    // Also match raw image URLs in markdown (e.g., from img tags converted to markdown)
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
    
    // Extract hero image URL from the block
    const imageMatch = block.match(patterns.image);
    if (imageMatch) {
      const urlMatch = imageMatch[0].match(/\((https?:\/\/[^\s)]+)\)/);
      if (urlMatch) listing.image_url = urlMatch[1];
    }
    // Fallback: try alt image pattern from raw HTML references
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

async function saveListings(
  supabase: any,
  allListings: BusListing[],
  siteName: string,
  isAuction: boolean,
  region: string,
  targetUrl: string,
) {
  const uniqueListings = new Map<string, BusListing>();
  for (const listing of allListings) {
    const key = `${listing.title}-${listing.year}-${listing.asking_price}`;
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
    const { data: inserted, error: insertError } = await supabase
      .from('scraped_comparables')
      .insert(listingsToInsert)
      .select();
    if (insertError) {
      console.error('Insert error:', insertError);
    } else {
      insertedCount = inserted?.length || 0;
    }
  }

  return { itemsFound: allListings.length, itemsSaved: insertedCount };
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

// Scrape a single page
async function scrapeSinglePage(
  firecrawlApiKey: string,
  targetUrl: string,
  waitFor: number = 5000,
): Promise<{ markdown: string; sourceURL: string } | null> {
  console.log(`Scraping page: ${targetUrl}`);
  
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
      waitFor,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    console.error('Firecrawl scrape error:', data);
    return null;
  }

  const markdown = data.data?.markdown || data.markdown || '';
  const sourceURL = data.data?.metadata?.sourceURL || targetUrl;
  console.log(`Scrape returned ${markdown.length} chars of markdown`);
  return { markdown, sourceURL };
}

// Start an async crawl
async function startCrawl(
  firecrawlApiKey: string,
  targetUrl: string,
  maxPages: number,
): Promise<string | null> {
  console.log(`Starting async crawl for: ${targetUrl}, limit ${maxPages}`);
  
  const response = await fetch('https://api.firecrawl.dev/v1/crawl', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${firecrawlApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: targetUrl,
      limit: Math.min(maxPages, 100),
      maxDepth: 10,
      scrapeOptions: {
        formats: ['markdown'],
        onlyMainContent: true,
      },
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    console.error('Firecrawl crawl start error:', data);
    return null;
  }

  console.log(`Crawl started with ID: ${data.id}`);
  return data.id;
}

// Cancel an active Firecrawl crawl
async function cancelCrawl(firecrawlApiKey: string, crawlId: string): Promise<void> {
  try {
    await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${firecrawlApiKey}` },
    });
    console.log(`Cancelled crawl ${crawlId}`);
  } catch (e) {
    console.error('Failed to cancel crawl:', e);
  }
}

// Poll crawl status with timeout and cancellation support
async function pollCrawlWithTimeout(
  firecrawlApiKey: string,
  crawlId: string,
  supabase: any,
  jobId: string | undefined,
  maxWaitMs: number = 120000,
): Promise<any> {
  const startTime = Date.now();
  let lastCompleted = 0;

  while (Date.now() - startTime < maxWaitMs) {
    await new Promise(resolve => setTimeout(resolve, 4000));

    // Check for cancellation
    if (jobId && await isJobCancelled(supabase, jobId)) {
      console.log('Job cancelled by user, aborting crawl');
      await cancelCrawl(firecrawlApiKey, crawlId);
      throw new Error('Job cancelled by user');
    }

    const statusResponse = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
      headers: { 'Authorization': `Bearer ${firecrawlApiKey}` },
    });
    const statusData = await statusResponse.json();

    const completed = statusData.completed || 0;
    const total = statusData.total || 0;

    if (jobId && completed !== lastCompleted) {
      lastCompleted = completed;
      await supabase
        .from('scrape_jobs')
        .update({ pages_scraped: completed })
        .eq('id', jobId);
    }

    if (statusData.status === 'completed') {
      return statusData;
    } else if (statusData.status === 'failed') {
      throw new Error(statusData.error || 'Crawl failed');
    }

    console.log(`Crawl progress: ${completed}/${total} pages`);
  }

  // Timeout — return partial results
  console.warn(`Crawl polling timed out after ${maxWaitMs}ms, fetching partial results`);
  const finalResponse = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
    headers: { 'Authorization': `Bearer ${firecrawlApiKey}` },
  });
  return await finalResponse.json();
}

// Scrape mode with per-site pagination and cancellation checks
async function scrapeWithPagination(
  firecrawlApiKey: string,
  targetUrl: string,
  siteName: string,
  isAuction: boolean,
  region: string,
  pagination: SitePagination,
  maxPages: number,
  supabase: any,
  jobId: string | undefined,
): Promise<{ allListings: BusListing[]; pagesScraped: number }> {
  const allListings: BusListing[] = [];
  let pagesScraped = 0;
  // maxPages=0 means unlimited (cap at 500 to prevent runaway)
  const pagesToScrape = maxPages === 0 ? 500 : Math.min(maxPages, 500);
  let consecutiveEmpty = 0;

  for (let pageIndex = 0; pageIndex < pagesToScrape; pageIndex++) {
    // Check cancellation before each page
    if (jobId && await isJobCancelled(supabase, jobId)) {
      console.log('Job cancelled by user during scrape pagination');
      break;
    }

    const pageUrl = pageIndex === 0 ? targetUrl : buildPaginatedUrl(targetUrl, pagination, pageIndex);
    console.log(`Scraping page ${pageIndex + 1}/${pagesToScrape}: ${pageUrl}`);

    const result = await scrapeSinglePage(firecrawlApiKey, pageUrl, 5000);
    if (!result || result.markdown.length < 100) {
      console.log(`Page ${pageIndex + 1} returned insufficient content, stopping`);
      consecutiveEmpty++;
      if (consecutiveEmpty >= 2) break; // Stop after 2 empty pages
      continue;
    }
    consecutiveEmpty = 0;

    const listings = parseBusListings(result.markdown, siteName);
    listings.forEach(l => {
      l.source_url = result.sourceURL;
      l.is_auction = isAuction;
      l.country = region;
    });
    allListings.push(...listings);
    pagesScraped++;

    // Update progress in real-time
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        pages_scraped: pagesScraped,
        items_found: allListings.length,
      }).eq('id', jobId);
    }

    console.log(`Page ${pageIndex + 1}: found ${listings.length} listings (total: ${allListings.length})`);
    
    if (pageIndex < pagesToScrape - 1) {
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  return { allListings, pagesScraped };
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

    const { siteId, customUrl, maxPages = 10, jobId }: ScrapeRequest = await req.json();

    // Find the site config
    let targetUrl: string;
    let siteName: string;
    let isAuction = false;
    let region = 'EU';
    let useScrapeFallback = false;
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
      useScrapeFallback = site.useScrapeFallback;
      pagination = site.pagination;
    } else {
      return new Response(
        JSON.stringify({ success: false, error: 'Either siteId or customUrl is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Starting scrape of ${siteName} (${targetUrl}), max ${maxPages} pages, mode: ${useScrapeFallback ? 'scrape' : 'crawl'}`);

    // Update job status
    if (jobId) {
      await supabase
        .from('scrape_jobs')
        .update({ status: 'running', started_at: new Date().toISOString() })
        .eq('id', jobId);
    }

    let allListings: BusListing[] = [];
    let pagesScraped = 0;

    if (useScrapeFallback) {
      // ─── SCRAPE MODE (with per-site pagination) ────────────────
      const result = await scrapeWithPagination(
        firecrawlApiKey, targetUrl, siteName, isAuction, region,
        pagination, maxPages, supabase, jobId,
      );
      allListings = result.allListings;
      pagesScraped = result.pagesScraped;
    } else {
      // ─── CRAWL MODE with automatic fallback to scrape ──────────
      const crawlId = await startCrawl(firecrawlApiKey, targetUrl, maxPages);
      
      if (!crawlId) {
        console.log('Crawl failed to start, falling back to scrape mode');
        const result = await scrapeWithPagination(
          firecrawlApiKey, targetUrl, siteName, isAuction, region,
          pagination, maxPages, supabase, jobId,
        );
        allListings = result.allListings;
        pagesScraped = result.pagesScraped;
      } else {
        const crawlResults = await pollCrawlWithTimeout(firecrawlApiKey, crawlId, supabase, jobId);
        pagesScraped = crawlResults.completed || 0;

        for (const page of crawlResults.data || []) {
          if (page.markdown) {
            const listings = parseBusListings(page.markdown, siteName);
            listings.forEach(l => {
              l.source_url = page.metadata?.sourceURL || targetUrl;
              l.is_auction = isAuction;
              l.country = region;
            });
            allListings.push(...listings);
          }
        }

        // ─── AUTOMATIC FALLBACK: if crawl returned 0 pages, retry with scrape ───
        if (pagesScraped === 0 || allListings.length === 0) {
          console.log(`Crawl returned ${pagesScraped} pages / ${allListings.length} listings — falling back to scrape mode`);
          
          if (jobId) {
            await supabase.from('scrape_jobs').update({
              error_message: 'Crawl returned 0 results, retrying with scrape mode...',
            }).eq('id', jobId);
          }

          const result = await scrapeWithPagination(
            firecrawlApiKey, targetUrl, siteName, isAuction, region,
            pagination, maxPages, supabase, jobId,
          );
          allListings = result.allListings;
          pagesScraped = result.pagesScraped;
        }
      }
    }

    // Check cancellation before saving
    if (jobId && await isJobCancelled(supabase, jobId)) {
      console.log('Job was cancelled, skipping save');
      return new Response(
        JSON.stringify({ success: true, pagesScraped, itemsFound: allListings.length, itemsSaved: 0, site: siteName, cancelled: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Parsed ${allListings.length} potential bus listings from ${pagesScraped} pages`);

    // Save to database
    const { itemsFound, itemsSaved } = await saveListings(
      supabase, allListings, siteName, isAuction, region, targetUrl
    );

    // Final job update
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        status: 'completed',
        pages_scraped: pagesScraped,
        items_found: itemsFound,
        items_saved: itemsSaved,
        error_message: null,
        completed_at: new Date().toISOString(),
      }).eq('id', jobId);

      // Log to firecrawl_usage for historical tracking
      await supabase.from('firecrawl_usage').insert({
        pages_scraped: pagesScraped,
        job_id: jobId,
        source_site: siteName,
      });
    }

    console.log(`Successfully saved ${itemsSaved} listings`);

    return new Response(
      JSON.stringify({ success: true, pagesScraped, itemsFound, itemsSaved, site: siteName }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in scrape-bus-listings:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Don't overwrite cancelled status
    if (errorMessage === 'Job cancelled by user') {
      return new Response(
        JSON.stringify({ success: true, cancelled: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Try to update job as failed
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
