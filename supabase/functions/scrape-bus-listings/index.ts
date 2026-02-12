import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// EU-focused bus auction sites with their bus listing URLs
const EU_BUS_SITES = [
  {
    id: 'fleequid',
    name: 'Fleequid',
    url: 'https://fleequid.com/en',
    busListingUrl: 'https://fleequid.com/en/auctions',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: false,
  },
  {
    id: 'truckscout24',
    name: 'TruckScout24',
    url: 'https://www.truckscout24.com',
    busListingUrl: 'https://www.truckscout24.com/buses/used',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: false,
  },
  {
    id: 'autoline',
    name: 'Autoline',
    url: 'https://autoline.info',
    busListingUrl: 'https://autoline.info/-/buses--c65',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: false,
  },
  {
    id: 'bpi_auctions',
    name: 'BPI Auctions',
    url: 'https://www.bpiauctions.com',
    busListingUrl: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/',
    region: 'UK',
    isAuction: true,
    useScrapeFallback: false,
  },
  {
    id: 'troostwijk',
    name: 'Troostwijk Auctions',
    url: 'https://www.troostwijkauctions.com',
    busListingUrl: 'https://www.troostwijkauctions.com/en/c/transport-logistics/group-transport/touringcars/7a8b1d65-fedc-46e4-8506-5debb7136c8f',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true, // JS-heavy SPA
  },
  {
    id: 'euro_auctions',
    name: 'Euro Auctions',
    url: 'https://www.euroauctions.com',
    busListingUrl: 'https://www.euroauctions.com/en/equipment-search/commercial-vehicles/buses',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true, // JS-heavy SPA
  },
  {
    id: 'tradus',
    name: 'Tradus',
    url: 'https://www.tradus.com',
    busListingUrl: 'https://www.tradus.com/en/buses',
    region: 'EU',
    isAuction: false,
    useScrapeFallback: false,
  },
  {
    id: 'belgian_bus_sales',
    name: 'Belgian Bus Sales',
    url: 'https://www.belgianbussales.com',
    busListingUrl: 'https://www.belgianbussales.com/en/vehicles',
    region: 'BE',
    isAuction: false,
    useScrapeFallback: false,
  },
  {
    id: 'rbauction',
    name: 'Ritchie Bros (RB Auction)',
    url: 'https://www.rbauction.eu',
    busListingUrl: 'https://www.rbauction.eu/search?listingStatuses=Sold&categories=buses&rbaLocationLevelOne=EUR',
    region: 'EU',
    isAuction: true,
    useScrapeFallback: true, // JS-heavy SPA, crawl returns 0 pages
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
        if (modelMatch) {
          listing.model = modelMatch[1]?.trim();
        }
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
  jobId?: string,
) {
  // Deduplicate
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

// Scrape a single page (for JS-heavy SPAs where crawl returns 0 pages)
async function scrapeSinglePage(
  firecrawlApiKey: string,
  targetUrl: string,
  waitFor: number = 5000,
): Promise<{ markdown: string; sourceURL: string } | null> {
  console.log(`Using scrape (single-page) for: ${targetUrl}`);
  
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

// Start an async crawl and return the crawl ID (non-blocking)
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

// Poll crawl status with a timeout guard
async function pollCrawlWithTimeout(
  firecrawlApiKey: string,
  crawlId: string,
  supabase: any,
  jobId: string | undefined,
  maxWaitMs: number = 120000, // 2 min max to stay within edge function limits
): Promise<any> {
  const startTime = Date.now();
  let lastCompleted = 0;

  while (Date.now() - startTime < maxWaitMs) {
    await new Promise(resolve => setTimeout(resolve, 4000));

    const statusResponse = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
      headers: { 'Authorization': `Bearer ${firecrawlApiKey}` },
    });
    const statusData = await statusResponse.json();

    const completed = statusData.completed || 0;
    const total = statusData.total || 0;

    // Update job progress in DB for real-time frontend feedback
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

  // Timeout — return partial results if available
  console.warn(`Crawl polling timed out after ${maxWaitMs}ms, fetching partial results`);
  const finalResponse = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
    headers: { 'Authorization': `Bearer ${firecrawlApiKey}` },
  });
  return await finalResponse.json();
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
      // ─── SCRAPE MODE ───────────────────────────────────────────
      // For JS-heavy SPAs (RB Auction, Euro Auctions, etc.)
      // Scrape multiple pages by iterating pagination patterns
      const pagesToScrape = Math.min(maxPages, 10); // Limit for scrape mode
      
      for (let page = 1; page <= pagesToScrape; page++) {
        // Build paginated URL
        let pageUrl = targetUrl;
        if (targetUrl.includes('?')) {
          pageUrl = `${targetUrl}&page=${page}`;
        } else {
          pageUrl = `${targetUrl}?page=${page}`;
        }

        const result = await scrapeSinglePage(firecrawlApiKey, pageUrl, 5000);
        if (!result || result.markdown.length < 100) {
          console.log(`Page ${page} returned insufficient content, stopping pagination`);
          break;
        }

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
          await supabase
            .from('scrape_jobs')
            .update({ 
              pages_scraped: pagesScraped,
              items_found: allListings.length,
            })
            .eq('id', jobId);
        }

        console.log(`Page ${page}: found ${listings.length} listings (total: ${allListings.length})`);
        
        // Small delay between pages
        if (page < pagesToScrape) {
          await new Promise(r => setTimeout(r, 1000));
        }
      }
    } else {
      // ─── CRAWL MODE ────────────────────────────────────────────
      // For traditional sites with link-based navigation
      const crawlId = await startCrawl(firecrawlApiKey, targetUrl, maxPages);
      
      if (!crawlId) {
        if (jobId) {
          await supabase.from('scrape_jobs').update({
            status: 'failed',
            error_message: 'Failed to start crawl',
            completed_at: new Date().toISOString(),
          }).eq('id', jobId);
        }
        return new Response(
          JSON.stringify({ success: false, error: 'Failed to start crawl' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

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
    }

    console.log(`Parsed ${allListings.length} potential bus listings from ${pagesScraped} pages`);

    // Save to database
    const { itemsFound, itemsSaved } = await saveListings(
      supabase, allListings, siteName, isAuction, region, targetUrl, jobId
    );

    // Final job update
    if (jobId) {
      await supabase.from('scrape_jobs').update({
        status: 'completed',
        pages_scraped: pagesScraped,
        items_found: itemsFound,
        items_saved: itemsSaved,
        completed_at: new Date().toISOString(),
      }).eq('id', jobId);
    }

    console.log(`Successfully saved ${itemsSaved} listings`);

    return new Response(
      JSON.stringify({
        success: true,
        pagesScraped,
        itemsFound,
        itemsSaved,
        site: siteName,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in scrape-bus-listings:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Try to update job as failed
    try {
      const { jobId } = await new Response(req.clone().body).json().catch(() => ({ jobId: null }));
      if (jobId) {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        await supabase.from('scrape_jobs').update({
          status: 'failed',
          error_message: errorMessage,
          completed_at: new Date().toISOString(),
        }).eq('id', jobId);
      }
    } catch (_) { /* best-effort */ }

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
