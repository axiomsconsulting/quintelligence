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
  },
  {
    id: 'truckscout24',
    name: 'TruckScout24',
    url: 'https://www.truckscout24.com',
    busListingUrl: 'https://www.truckscout24.com/buses/used',
    region: 'EU',
    isAuction: false,
  },
  {
    id: 'autoline',
    name: 'Autoline',
    url: 'https://autoline.info',
    busListingUrl: 'https://autoline.info/-/buses--c65',
    region: 'EU',
    isAuction: false,
  },
  {
    id: 'bpi_auctions',
    name: 'BPI Auctions',
    url: 'https://www.bpiauctions.com',
    busListingUrl: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/',
    region: 'UK',
    isAuction: true,
  },
  {
    id: 'troostwijk',
    name: 'Troostwijk Auctions',
    url: 'https://www.troostwijkauctions.com',
    busListingUrl: 'https://www.troostwijkauctions.com/en/c/transport-logistics/group-transport/touringcars/7a8b1d65-fedc-46e4-8506-5debb7136c8f',
    region: 'EU',
    isAuction: true,
  },
  {
    id: 'euro_auctions',
    name: 'Euro Auctions',
    url: 'https://www.euroauctions.com',
    busListingUrl: 'https://www.euroauctions.com/en/equipment-search/commercial-vehicles/buses',
    region: 'EU',
    isAuction: true,
  },
  {
    id: 'tradus',
    name: 'Tradus',
    url: 'https://www.tradus.com',
    busListingUrl: 'https://www.tradus.com/en/buses',
    region: 'EU',
    isAuction: false,
  },
  {
    id: 'belgian_bus_sales',
    name: 'Belgian Bus Sales',
    url: 'https://www.belgianbussales.com',
    busListingUrl: 'https://www.belgianbussales.com/en/vehicles',
    region: 'BE',
    isAuction: false,
  },
  {
    id: 'rbauction',
    name: 'Ritchie Bros (RB Auction)',
    url: 'https://www.rbauction.eu',
    busListingUrl: 'https://www.rbauction.eu/search?listingStatuses=Sold&categories=buses&rbaLocationLevelOne=EUR',
    region: 'EU',
    isAuction: true,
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
  
  // Common patterns for bus listings
  const patterns = {
    // Price patterns
    price: /(?:€|EUR|£|GBP)\s*([\d,.']+)|(\d{1,3}(?:[.,]\d{3})*)\s*(?:€|EUR|£|GBP)/gi,
    // Year patterns (4 digits between 1990-2030)
    year: /\b(19[9][0-9]|20[0-3][0-9])\b/g,
    // Mileage patterns
    mileage: /(\d{1,3}(?:[.,]\d{3})*)\s*(?:km|miles|mi)/gi,
    // Euro norm patterns
    euroNorm: /(?:Euro|EURO|EEV)\s*([3-6]|VI|V|IV|III)/gi,
    // Power patterns
    power: /(\d{2,4})\s*(?:kW|KW|hp|HP|PS)/gi,
    // Seating
    seats: /(\d{1,3})\s*(?:seats|seater|places|Sitze|sièges)/gi,
  };

  // Known bus manufacturers
  const busManufacturers = [
    'Mercedes', 'Mercedes-Benz', 'MAN', 'Volvo', 'Scania', 'Iveco',
    'Setra', 'Van Hool', 'VanHool', 'Neoplan', 'Irizar', 'VDL',
    'Temsa', 'Otokar', 'King Long', 'Yutong', 'BYD', 'Solaris',
    'Alexander Dennis', 'Plaxton', 'Optare', 'Wright', 'Bova',
    'Irisbus', 'Heuliez', 'DAF', 'Dennis', 'Ayats', 'Caetano',
    'Beulas', 'Sunsundegui', 'Marcopolo'
  ];

  // Split content into potential listing blocks
  const blocks = markdown.split(/\n(?=#{1,3}\s|[-*]\s|\d+\.\s)/);
  
  for (const block of blocks) {
    if (block.length < 50) continue; // Skip very short blocks
    
    const listing: BusListing = {};
    
    // Try to find manufacturer
    for (const mfr of busManufacturers) {
      const mfrRegex = new RegExp(`\\b${mfr}\\b`, 'i');
      if (mfrRegex.test(block)) {
        listing.make = mfr;
        
        // Try to extract model after manufacturer
        const modelMatch = block.match(new RegExp(`${mfr}[\\s-]*(\\w+(?:\\s+\\w+)?)`, 'i'));
        if (modelMatch) {
          listing.model = modelMatch[1]?.trim();
        }
        break;
      }
    }
    
    // Extract year
    const yearMatches = block.match(patterns.year);
    if (yearMatches) {
      const years = yearMatches.map(y => parseInt(y)).filter(y => y >= 1990 && y <= 2030);
      if (years.length > 0) {
        listing.year = Math.max(...years); // Take most recent year
      }
    }
    
    // Extract price
    const priceMatch = block.match(patterns.price);
    if (priceMatch) {
      const priceStr = priceMatch[0].replace(/[^\d]/g, '');
      const price = parseInt(priceStr);
      if (price > 1000 && price < 1000000) { // Reasonable bus price range
        listing.asking_price = price;
        listing.currency = priceMatch[0].includes('£') || priceMatch[0].includes('GBP') ? 'GBP' : 'EUR';
      }
    }
    
    // Extract mileage
    const mileageMatch = block.match(patterns.mileage);
    if (mileageMatch) {
      const mileageStr = mileageMatch[0].replace(/[^\d]/g, '');
      const mileage = parseInt(mileageStr);
      if (mileage > 0 && mileage < 2000000) {
        listing.mileage = mileage;
      }
    }
    
    // Extract Euro norm
    const euroMatch = block.match(patterns.euroNorm);
    if (euroMatch) {
      listing.euro_norm = euroMatch[0].toUpperCase().replace(/\s+/g, ' ');
    }
    
    // Extract power
    const powerMatch = block.match(patterns.power);
    if (powerMatch) {
      const powerStr = powerMatch[0].replace(/[^\d]/g, '');
      const power = parseInt(powerStr);
      // Convert HP to kW if needed
      if (powerMatch[0].toLowerCase().includes('hp') || powerMatch[0].toLowerCase().includes('ps')) {
        listing.engine_power_kw = Math.round(power * 0.7457);
      } else {
        listing.engine_power_kw = power;
      }
    }
    
    // Extract seats
    const seatsMatch = block.match(patterns.seats);
    if (seatsMatch) {
      const seats = parseInt(seatsMatch[0].replace(/[^\d]/g, ''));
      if (seats > 0 && seats < 100) {
        listing.seating_capacity = seats;
      }
    }
    
    // Create title from extracted data
    if (listing.make || listing.year) {
      listing.title = [listing.make, listing.model, listing.year].filter(Boolean).join(' ');
    }
    
    // Only add if we found meaningful data
    if (listing.make || (listing.year && listing.asking_price)) {
      listings.push(listing);
    }
  }
  
  return listings;
}

// Calculate data quality score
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY') || Deno.env.get('FIRECRAWL_API_KEY_1');
    if (!firecrawlApiKey) {
      console.error('Firecrawl API key not configured');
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
    } else {
      return new Response(
        JSON.stringify({ success: false, error: 'Either siteId or customUrl is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Starting scrape of ${siteName} (${targetUrl}), max ${maxPages} pages`);

    // Update job status if jobId provided
    if (jobId) {
      await supabase
        .from('scrape_jobs')
        .update({ status: 'running', started_at: new Date().toISOString() })
        .eq('id', jobId);
    }

    // Check if this is an RB Auction crawl and we have credentials
    const isRBAuction = siteId === 'rbauction' || targetUrl.toLowerCase().includes('rbauction');
    const rbEmail = Deno.env.get('RBAUCTION_EMAIL');
    const rbPassword = Deno.env.get('RBAUCTION_PASSWORD');
    const useRBAuth = isRBAuction && rbEmail && rbPassword;

    if (useRBAuth) {
      console.log('RB Auction crawl — using authenticated scraping with stored credentials');
    }

    // Build crawl options
    const crawlOptions: any = {
      url: targetUrl,
      limit: Math.min(maxPages, 100),
      maxDepth: 10,
      scrapeOptions: {
        formats: ['markdown'],
        onlyMainContent: true,
        ...(useRBAuth ? { waitFor: 5000 } : {}),
      },
    };

    // Add login actions for RB Auction authenticated crawling
    if (useRBAuth) {
      crawlOptions.scrapeOptions.actions = [
        { type: 'wait', milliseconds: 2000 },
        { type: 'click', selector: 'a[href*="login"], a[href*="signin"], button[data-testid="login"], .login-btn, [class*="sign-in"], [class*="login"]' },
        { type: 'wait', milliseconds: 2000 },
        { type: 'fill', selector: 'input[type="email"], input[name="email"], input[name="username"], input[id*="email"], input[id*="username"]', value: rbEmail },
        { type: 'wait', milliseconds: 500 },
        { type: 'fill', selector: 'input[type="password"], input[name="password"], input[id*="password"]', value: rbPassword },
        { type: 'wait', milliseconds: 500 },
        { type: 'click', selector: 'button[type="submit"], input[type="submit"], button[class*="login"], button[class*="sign"]' },
        { type: 'wait', milliseconds: 3000 },
      ];
    }

    // Use Firecrawl to crawl the site
    // Note: maxDepth increased to 10 to handle deep URL paths like auction category pages
    const crawlResponse = await fetch('https://api.firecrawl.dev/v1/crawl', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(crawlOptions),
    });

    const crawlData = await crawlResponse.json();

    if (!crawlResponse.ok) {
      console.error('Firecrawl crawl error:', crawlData);
      
      if (jobId) {
        await supabase
          .from('scrape_jobs')
          .update({ 
            status: 'failed', 
            error_message: crawlData.error || 'Crawl failed',
            completed_at: new Date().toISOString()
          })
          .eq('id', jobId);
      }
      
      return new Response(
        JSON.stringify({ success: false, error: crawlData.error || 'Crawl failed' }),
        { status: crawlResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle async crawl - poll for results
    const crawlId = crawlData.id;
    let crawlComplete = false;
    let crawlResults: any = null;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes max wait

    while (!crawlComplete && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      
      const statusResponse = await fetch(`https://api.firecrawl.dev/v1/crawl/${crawlId}`, {
        headers: {
          'Authorization': `Bearer ${firecrawlApiKey}`,
        },
      });
      
      const statusData = await statusResponse.json();
      
      if (statusData.status === 'completed') {
        crawlComplete = true;
        crawlResults = statusData;
      } else if (statusData.status === 'failed') {
        throw new Error(statusData.error || 'Crawl failed');
      }
      
      attempts++;
      
      // Update job progress
      if (jobId && statusData.completed) {
        await supabase
          .from('scrape_jobs')
          .update({ pages_scraped: statusData.completed })
          .eq('id', jobId);
      }
    }

    if (!crawlResults) {
      throw new Error('Crawl timed out');
    }

    console.log(`Crawl completed: ${crawlResults.completed} pages`);

    // Parse listings from crawled content
    const allListings: BusListing[] = [];
    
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

    console.log(`Parsed ${allListings.length} potential bus listings`);

    // Deduplicate by title+year+price
    const uniqueListings = new Map<string, BusListing>();
    for (const listing of allListings) {
      const key = `${listing.title}-${listing.year}-${listing.asking_price}`;
      if (!uniqueListings.has(key)) {
        uniqueListings.set(key, listing);
      }
    }

    // Insert into database
    const listingsToInsert = Array.from(uniqueListings.values())
      .filter(l => calculateQualityScore(l) >= 35) // Only keep quality listings
      .map(l => ({
        source_site: siteName,
        source_url: l.source_url,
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
        is_auction: l.is_auction,
        country: l.country,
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

    // Update job status
    if (jobId) {
      await supabase
        .from('scrape_jobs')
        .update({ 
          status: 'completed',
          pages_scraped: crawlResults.completed,
          items_found: allListings.length,
          items_saved: insertedCount,
          completed_at: new Date().toISOString()
        })
        .eq('id', jobId);
    }

    console.log(`Successfully saved ${insertedCount} listings`);

    return new Response(
      JSON.stringify({
        success: true,
        pagesScraped: crawlResults.completed,
        itemsFound: allListings.length,
        itemsSaved: insertedCount,
        site: siteName,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in scrape-bus-listings:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
