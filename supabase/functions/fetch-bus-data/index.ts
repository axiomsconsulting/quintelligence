import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { DOMParser } from "https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type ExtractionSource = 'regex' | 'ai' | 'manual';

interface ExtractionSources {
  make?: ExtractionSource;
  model?: ExtractionSource;
  year?: ExtractionSource;
  mileage?: ExtractionSource;
  price?: ExtractionSource;
  vin?: ExtractionSource;
  euro_norm?: ExtractionSource;
  kw?: ExtractionSource;
  height?: ExtractionSource;
  condition_rating?: ExtractionSource;
  service_history_type?: ExtractionSource;
}

interface ScrapedBusData {
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  currency: string | null;
  price: number | null;
  vin: string | null;
  service_history_type: string | null;
  condition_rating: number | null;
  source_url: string;
  source: string;
  extraction_sources?: ExtractionSources;
  image_url?: string | null;
  // Extended feature fields
  seats?: number | null;
  fuel_type?: string | null;
  gearbox_type?: string | null;
  ac?: boolean | null;
  toilet?: boolean | null;
  wifi?: boolean | null;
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

function extractMakeModelFromUrl(url: string): { make: string | null; model: string | null } {
  // Common bus/truck makes to look for
  const knownMakes = [
    'MERCEDES-BENZ', 'MERCEDES', 'MAN', 'VOLVO', 'SCANIA', 'IVECO', 
    'SETRA', 'NEOPLAN', 'VDL', 'TEMSA', 'IRIZAR', 'VAN HOOL',
    'SOLARIS', 'OTOKAR', 'KING LONG', 'YUTONG', 'BYD', 'DENNIS',
    'ALEXANDER DENNIS', 'OPTARE', 'WRIGHT', 'HINO', 'ISUZU'
  ];
  
  const urlParts = url.toLowerCase().split('/');
  const urlFull = url.toUpperCase();
  
  let make: string | null = null;
  let model: string | null = null;
  
  for (const knownMake of knownMakes) {
    const makePattern = knownMake.toLowerCase().replace(/-/g, '[-/]?').replace(/ /g, '[-/ ]?');
    const regex = new RegExp(makePattern, 'i');
    
    if (regex.test(url)) {
      make = knownMake.replace('-', ' ');
      
      // For Truckscout24-style URLs: .../mercedes-benz/citaro/...
      const makeIndex = urlParts.findIndex(p => regex.test(p));
      if (makeIndex !== -1 && urlParts[makeIndex + 1]) {
        const nextPart = urlParts[makeIndex + 1];
        // Skip if it looks like an ID
        if (!nextPart.match(/^(mobile-|[a-f0-9]{8,})/i)) {
          model = nextPart.replace(/-/g, ' ').toUpperCase();
        }
      }
      
      // For Autoline-style URLs: MERCEDES-BENZ-Tourismo-RHD--24041...
      const lastPart = urlParts[urlParts.length - 1] || '';
      const dashMatch = lastPart.match(new RegExp(`${makePattern}[/-]([a-z0-9-]+?)(?:--|$)`, 'i'));
      if (dashMatch && dashMatch[1]) {
        const modelStr = dashMatch[1].replace(/-/g, ' ').trim();
        if (modelStr && !modelStr.match(/^\d+$/)) {
          model = modelStr.toUpperCase();
        }
      }
      
      break;
    }
  }
  
  return { make, model };
}

function parseMobileDeMarkdown(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing mobile.de markdown content...');
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;

  // Extract make/model from image alt text or title (e.g., "Volkswagen T6 inkl. Salty Blue Basic Ausbau")
  const titleMatch = markdown.match(/!\[([^\]]+)\]\([^)]+\?rule=mo-360\)/);
  if (titleMatch && titleMatch[1]) {
    const title = titleMatch[1];
    // Known vehicle makes
    const knownMakes = ['Volkswagen', 'VW', 'Mercedes-Benz', 'Mercedes', 'MAN', 'Volvo', 'Scania', 'Iveco', 'Setra', 'Neoplan', 'BMW', 'Audi', 'Ford', 'Opel', 'Renault', 'Peugeot', 'Citroen', 'Fiat'];
    for (const knownMake of knownMakes) {
      if (title.toLowerCase().includes(knownMake.toLowerCase())) {
        make = knownMake === 'VW' ? 'Volkswagen' : knownMake;
        // Extract model - everything after the make until special characters
        const makeIndex = title.toLowerCase().indexOf(knownMake.toLowerCase());
        const afterMake = title.substring(makeIndex + knownMake.length).trim();
        const modelMatch = afterMake.match(/^([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)?)/);
        if (modelMatch) {
          model = modelMatch[1].trim();
        }
        break;
      }
    }
  }
  
  // Extract year from "Erstzulassung" format (e.g., "06/2018" or just near Erstzulassung)
  const yearPatterns = [
    /Erstzulassung\s*\n*\s*(\d{1,2})\/(\d{4})/i,
    /Erstzulassung[:\s]*(\d{4})/i,
    /(\d{1,2})\/(\d{4})/,
  ];
  for (const pattern of yearPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      // If format is MM/YYYY, year is in second group
      const yearStr = match[2] || match[1];
      const parsed = parseInt(yearStr);
      if (parsed >= 1990 && parsed <= 2030) {
        year = parsed;
        break;
      }
    }
  }
  
  // Extract mileage from "Kilometerstand" or "xxx.xxx km" format
  const mileagePatterns = [
    /Kilometerstand\s*\n*\s*([\d.,]+)\s*km/i,
    /([\d.,]+)\s*km\b/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[.,]/g, '');
      const parsed = parseInt(cleaned);
      if (parsed > 1000 && parsed < 2000000) {
        mileage = parsed;
        break;
      }
    }
  }
  
  // Extract price - look for standalone price format "39.900 €" or "### Preis\n\n39.900 €"
  const pricePatterns = [
    /###\s*Preis\s*\n+\s*([\d.,]+)\s*€/i,
    /\n([\d.,]+)\s*€\s*\n/,
    /([\d.,]+)\s*€(?:\s*\n|\s*$)/,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      if (parsed > 1000 && parsed < 1000000) {
        price = parsed;
        break;
      }
    }
  }
  
  // Extract service history - look for "Scheckheftgepflegt" (German for full service history)
  if (/scheckheftgepflegt|scheckheft\s*gepflegt/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/inspektion\s*neu/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/garantie|gewährleistung/i.test(markdown)) {
    service_history_type = 'partial';
  }
  
  // Condition - mobile.de doesn't usually have explicit ratings, infer from listing
  if (/neuwertig|wie\s*neu|top\s*zustand/i.test(markdown)) {
    condition_rating = 9;
  } else if (/sehr\s*gut|gepflegt/i.test(markdown)) {
    condition_rating = 8;
  } else if (/gut|gebrauchtfahrzeug/i.test(markdown)) {
    condition_rating = 7;
  }
  
  console.log('mobile.de extracted:', { make, model, year, mileage, price, service_history_type, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source: 'mobile.de' };
}

function parseAutoScout24Markdown(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing AutoScout24 markdown content...');
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;

  // AutoScout24 titles are often in format "Make Model Year" or in H1 headings
  const titlePatterns = [
    /^#\s*(.+?)(?:\s*[-–]\s*AutoScout24)?$/m,
    /^##\s*(.+?)$/m,
  ];
  
  for (const pattern of titlePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1] && !match[1].toLowerCase().includes('cookie') && !match[1].toLowerCase().includes('search')) {
      const title = match[1].trim();
      const knownMakes = ['Mercedes-Benz', 'Mercedes', 'MAN', 'Volvo', 'Scania', 'Iveco', 'Setra', 'Neoplan', 'VW', 'Volkswagen', 'BMW', 'Audi', 'Ford', 'Opel', 'Renault', 'Peugeot', 'Citroen', 'Fiat', 'Toyota', 'Nissan'];
      for (const knownMake of knownMakes) {
        if (title.toLowerCase().includes(knownMake.toLowerCase())) {
          make = knownMake === 'VW' ? 'Volkswagen' : knownMake;
          const makeIdx = title.toLowerCase().indexOf(knownMake.toLowerCase());
          const afterMake = title.substring(makeIdx + knownMake.length).trim();
          const modelMatch = afterMake.match(/^([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+){0,2})/);
          if (modelMatch) {
            model = modelMatch[1].trim();
          }
          break;
        }
      }
      if (make) break;
    }
  }

  // Year - look for "Erstzulassung" or "First registration" patterns
  const yearPatterns = [
    /(?:erstzulassung|first\s*registration|baujahr|year)[:\s]*(\d{1,2})[\/\.](\d{4})/i,
    /(?:erstzulassung|first\s*registration|baujahr|year)[:\s]*(\d{4})/i,
    /\b(\d{1,2})\/(\d{4})\b/,
  ];
  for (const pattern of yearPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const yearStr = match[2] || match[1];
      const parsed = parseInt(yearStr);
      if (parsed >= 1990 && parsed <= 2030) {
        year = parsed;
        break;
      }
    }
  }

  // Mileage - AutoScout24 format
  const mileagePatterns = [
    /(?:kilometerstand|mileage|km-stand)[:\s]*([\d.,]+)\s*km/i,
    /([\d.,]+)\s*km\b/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[.,]/g, '');
      const parsed = parseInt(cleaned);
      if (parsed > 1000 && parsed < 2000000) {
        mileage = parsed;
        break;
      }
    }
  }

  // Price - look for Euro amounts
  const pricePatterns = [
    /(?:preis|price)[:\s]*([\d.,]+)\s*€/i,
    /€\s*([\d.,]+)/,
    /([\d.,]+)\s*€/,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      if (parsed > 1000 && parsed < 1000000) {
        price = parsed;
        break;
      }
    }
  }

  // Service history
  if (/scheckheftgepflegt|full\s*service|vollständig/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/service|wartung|inspektion/i.test(markdown)) {
    service_history_type = 'partial';
  }

  // Condition
  if (/neuwertig|wie\s*neu|excellent/i.test(markdown)) {
    condition_rating = 9;
  } else if (/sehr\s*gut|very\s*good/i.test(markdown)) {
    condition_rating = 8;
  } else if (/gut|good|gebraucht/i.test(markdown)) {
    condition_rating = 7;
  }

  console.log('AutoScout24 extracted:', { make, model, year, mileage, price, service_history_type, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source: 'autoscout24' };
}

function parseTruckScout24Markdown(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing TruckScout24 markdown content...');
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;

  // Try URL first - TruckScout24 URLs often contain make/model
  const urlData = extractMakeModelFromUrl(url);
  make = urlData.make;
  model = urlData.model;

  // Title from markdown headings
  const titleMatch = markdown.match(/^#\s*(.+?)$/m);
  if (titleMatch && titleMatch[1] && !make) {
    const title = titleMatch[1].trim();
    const knownMakes = ['Mercedes-Benz', 'Mercedes', 'MAN', 'Volvo', 'Scania', 'Iveco', 'Setra', 'Neoplan', 'VDL', 'Temsa', 'Irizar', 'Van Hool', 'Solaris', 'Otokar'];
    for (const knownMake of knownMakes) {
      if (title.toLowerCase().includes(knownMake.toLowerCase())) {
        make = knownMake;
        const makeIdx = title.toLowerCase().indexOf(knownMake.toLowerCase());
        const afterMake = title.substring(makeIdx + knownMake.length).trim();
        const modelMatch = afterMake.match(/^([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+){0,2})/);
        if (modelMatch) {
          model = modelMatch[1].trim();
        }
        break;
      }
    }
  }

  // Year patterns for German truck sites
  const yearPatterns = [
    /(?:erstzulassung|baujahr|year|ez)[:\s]*(\d{1,2})[\/\.](\d{4})/i,
    /(?:erstzulassung|baujahr|year|ez)[:\s]*(\d{4})/i,
    /\b(19|20)\d{2}\b/,
  ];
  for (const pattern of yearPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const yearStr = match[2] || match[1] || match[0];
      const parsed = parseInt(yearStr);
      if (parsed >= 1990 && parsed <= 2030) {
        year = parsed;
        break;
      }
    }
  }

  // Mileage
  const mileagePatterns = [
    /(?:kilometerstand|km|laufleistung)[:\s]*([\d.,]+)\s*(?:km)?/i,
    /([\d.,]+)\s*km\b/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[.,]/g, '');
      const parsed = parseInt(cleaned);
      if (parsed > 1000 && parsed < 2000000) {
        mileage = parsed;
        break;
      }
    }
  }

  // Price
  const pricePatterns = [
    /(?:preis|price|netto|brutto)[:\s]*([\d.,]+)\s*€/i,
    /€\s*([\d.,]+)/,
    /([\d.,]+)\s*€/,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      if (parsed > 1000 && parsed < 1000000) {
        price = parsed;
        break;
      }
    }
  }

  // VIN for trucks
  const vinMatch = markdown.match(/(?:VIN|FIN|Fahrgestellnummer)[:\s]*([A-HJ-NPR-Z0-9]{17})/i);
  if (vinMatch) {
    vin = vinMatch[1].toUpperCase();
  }

  // Service history
  if (/scheckheftgepflegt|full\s*service|komplett|vollständig/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/service|wartung|tüv|hu\s*\/?\s*au/i.test(markdown)) {
    service_history_type = 'partial';
  }

  // Condition
  if (/neuwertig|sehr\s*gut|excellent|top/i.test(markdown)) {
    condition_rating = 8;
  } else if (/gut|good|gebraucht/i.test(markdown)) {
    condition_rating = 7;
  } else if (/fair|befriedigend/i.test(markdown)) {
    condition_rating = 5;
  }

  console.log('TruckScout24 extracted:', { make, model, year, mileage, price, vin, service_history_type, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source: 'truckscout24' };
}

function parseAutolineMarkdown(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing Autoline markdown content...');
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;

  // Autoline URLs are very structured: .../MAKE-Model-variant--ID...
  const urlData = extractMakeModelFromUrl(url);
  make = urlData.make;
  model = urlData.model;

  // Title from H1 heading - Autoline format: "Make Model, Year"
  const titleMatch = markdown.match(/^#\s*(.+?)$/m);
  if (titleMatch && titleMatch[1]) {
    const title = titleMatch[1].trim();
    const knownMakes = ['Mercedes-Benz', 'Mercedes', 'MAN', 'Volvo', 'Scania', 'Iveco', 'Setra', 'Neoplan', 'VDL', 'Temsa', 'Irizar', 'Van Hool', 'Solaris', 'Otokar', 'Yutong', 'King Long', 'BYD'];
    
    if (!make) {
      for (const knownMake of knownMakes) {
        if (title.toLowerCase().includes(knownMake.toLowerCase())) {
          make = knownMake;
          const makeIdx = title.toLowerCase().indexOf(knownMake.toLowerCase());
          const afterMake = title.substring(makeIdx + knownMake.length).trim();
          // Autoline often has comma-separated: "Model, Year"
          const modelMatch = afterMake.match(/^([A-Za-z0-9\s]+?)(?:,|\s+\d{4}|$)/);
          if (modelMatch) {
            model = modelMatch[1].trim();
          }
          break;
        }
      }
    }
    
    // Extract year from title
    const yearMatch = title.match(/\b(19|20)\d{2}\b/);
    if (yearMatch) {
      year = parseInt(yearMatch[0]);
    }
  }

  // Year from specs
  if (!year) {
    const yearPatterns = [
      /(?:year|jahr|baujahr|année)[:\s]*(\d{4})/i,
      /(?:year\s*of\s*manufacture|production\s*year)[:\s]*(\d{4})/i,
    ];
    for (const pattern of yearPatterns) {
      const match = markdown.match(pattern);
      if (match && match[1]) {
        const parsed = parseInt(match[1]);
        if (parsed >= 1990 && parsed <= 2030) {
          year = parsed;
          break;
        }
      }
    }
  }

  // Mileage - Autoline uses various formats
  const mileagePatterns = [
    /(?:mileage|kilometerstand|kilométrage|km)[:\s]*([\d\s.,]+)\s*(?:km)?/i,
    /\*\*\s*([\d.,]+)\s*km\s*\*\*/i,
    /([\d.,]+)\s*km\b/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[\s.,]/g, '');
      const parsed = parseInt(cleaned);
      if (parsed > 1000 && parsed < 2000000) {
        mileage = parsed;
        break;
      }
    }
  }

  // Price - Autoline shows prices prominently
  const pricePatterns = [
    /(?:price|preis|prix)[:\s]*([\d\s.,]+)\s*€/i,
    /\*\*\s*([\d.,]+)\s*€\s*\*\*/,
    /€\s*([\d.,]+)/,
    /([\d.,]+)\s*€/,
    /\$\s*([\d.,]+)/,
    /([\d.,]+)\s*USD/i,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[\s.]/g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      if (parsed > 1000 && parsed < 1000000) {
        price = parsed;
        if (match[0].includes('$') || match[0].toLowerCase().includes('usd')) {
          currency = 'USD';
        }
        break;
      }
    }
  }

  // VIN
  const vinMatch = markdown.match(/(?:VIN|chassis)[:\s#]*([A-HJ-NPR-Z0-9]{17})/i);
  if (vinMatch) {
    vin = vinMatch[1].toUpperCase();
  }

  // Service history - Autoline often mentions maintenance
  if (/full\s*service|complete\s*history|complet|vollständig|scheckheft/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/service|maintenance|wartung|entretien/i.test(markdown)) {
    service_history_type = 'partial';
  }

  // Condition
  if (/excellent|ausgezeichnet|parfait|neuwertig/i.test(markdown)) {
    condition_rating = 9;
  } else if (/very\s*good|très\s*bon|sehr\s*gut/i.test(markdown)) {
    condition_rating = 8;
  } else if (/good|bon|gut|used|gebraucht/i.test(markdown)) {
    condition_rating = 7;
  }

  console.log('Autoline extracted:', { make, model, year, mileage, price, vin, service_history_type, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source: 'autoline' };
}

function parseFleequidMarkdown(markdown: string, url: string): ScrapedBusData & { euro_norm: string | null; kw: number | null; height: number | null; extraction_sources: ExtractionSources } {
  console.log('Parsing Fleequid markdown content...');
  
  // Debug: Log sections that might contain mileage
  const kmMatches = markdown.match(/.{0,50}(?:km|mileage|kilometers?|chilometr).{0,50}/gi);
  if (kmMatches) {
    console.log('Potential mileage sections found:', kmMatches.slice(0, 5));
  }
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;
  let euro_norm: string | null = null;
  let kw: number | null = null;
  let height: number | null = null;
  const extraction_sources: ExtractionSources = {};

  // UI text patterns to filter out from model names
  const uiTextPatterns = /\b(share|reference|bookmark|save|print|contact|request|info|details|specifications|description|overview|gallery|photos|images|bid|buy|auction|lot)\b/i;

  // Extract make from URL - Fleequid URLs contain make in path: /neoplan-skyliner-...
  const urlData = extractMakeModelFromUrl(url);
  if (urlData.make) {
    make = urlData.make;
    extraction_sources.make = 'regex';
  }
  if (urlData.model) {
    model = urlData.model;
    extraction_sources.model = 'regex';
  }

  // Title is typically in H1 format on Fleequid: "# NEOPLAN Skyliner"
  const titleMatch = markdown.match(/^#\s+([A-Z][A-Za-z0-9\s-]+?)(?:\s*\n|$)/m);
  if (titleMatch && titleMatch[1]) {
    let title = titleMatch[1].trim();
    // Remove any UI text that might have been captured
    title = title.split(/\s+/).filter(word => !uiTextPatterns.test(word)).join(' ');
    
    const knownMakes = ['NEOPLAN', 'MERCEDES-BENZ', 'MERCEDES', 'MAN', 'VOLVO', 'SCANIA', 'IVECO', 'SETRA', 'VDL', 'TEMSA', 'IRIZAR', 'VAN HOOL', 'SOLARIS', 'OTOKAR', 'KING LONG', 'YUTONG', 'BYD'];
    
    for (const knownMake of knownMakes) {
      if (title.toUpperCase().includes(knownMake)) {
        make = knownMake.replace('-', ' ');
        extraction_sources.make = 'regex';
        const makeIdx = title.toUpperCase().indexOf(knownMake);
        const afterMake = title.substring(makeIdx + knownMake.length).trim();
        if (afterMake) {
          // Clean model: take only alphanumeric words, filter UI text
          const modelWords = afterMake.split(/\s+/)
            .filter(word => !uiTextPatterns.test(word) && /^[A-Za-z0-9-]+$/.test(word))
            .slice(0, 2);
          if (modelWords.length > 0) {
            model = modelWords.join(' ');
            extraction_sources.model = 'regex';
          }
        }
        break;
      }
    }
  }

  // Extract year from "Year of manufacture" or similar patterns
  const yearPatterns = [
    /(?:year\s*of\s*manufacture|year|baujahr|anno|immatricolazione)[:\s]*(\d{4})/i,
    /(?:first\s*registration|erstzulassung)[:\s]*(?:\d{1,2}[\/-])?(\d{4})/i,
    /\*\*Year[:\s]*\*\*\s*(\d{4})/i,
  ];
  for (const pattern of yearPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const parsed = parseInt(match[1]);
      if (parsed >= 1990 && parsed <= 2030) {
        year = parsed;
        extraction_sources.year = 'regex';
        break;
      }
    }
  }

  // Extract mileage - Fleequid uses various formats for mileage/km display
  const mileagePatterns = [
    // Fleequid specific: "Kilometers: 508,171" or "Km: 508.171"
    /(?:kilometers?|chilometri)[:\s]*([\d.,\s]+)\s*(?:km)?/i,
    // Standard patterns
    /(?:mileage|km|kilometerstand|odometer|chilometraggio)[:\s]*([\d.,\s]+)\s*(?:km)?/i,
    /\*\*(?:Mileage|Km|Kilometers?)[:\s]*\*\*\s*([\d.,\s]+)/i,
    // Table row format: "| Mileage | 508,171 km |"
    /\|\s*(?:mileage|km|kilometers?)\s*\|\s*([\d.,\s]+)\s*(?:km)?\s*\|/i,
    // Key-value format: "Mileage 508,171 km"
    /(?:mileage|kilometers?|km)\s+([\d]{1,3}[.,\s]?[\d]{3}[.,\s]?[\d]{0,3})\s*km/i,
    // Standalone large number followed by km (for 6-digit mileage)
    /([\d]{1,3}[.,\s]?[\d]{3}[.,\s]?[\d]{3})\s*km/i,
    // Format with non-breaking spaces or special characters
    /([\d]{3}[\s\u00A0.,]?[\d]{3})\s*km/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      // Clean: remove spaces, non-breaking spaces, and handle European number format
      const cleaned = match[1].replace(/[\s\u00A0]/g, '').replace(/\./g, '').replace(',', '');
      const parsed = parseInt(cleaned);
      if (parsed > 1000 && parsed < 3000000) {
        mileage = parsed;
        extraction_sources.mileage = 'regex';
        console.log('Mileage extracted via pattern:', pattern.toString(), '-> value:', mileage);
        break;
      }
    }
  }

  // Extract price - Fleequid shows prices in EUR format, including "Current price" pattern
  const pricePatterns = [
    /(?:current\s*price|price|preis|prezzo)[:\s]*([\d.,\s]+)\s*€/i,
    /\*\*(?:Current\s*)?Price[:\s]*\*\*\s*([\d.,\s]+)\s*€?/i,
    /€\s*([\d.,\s]+)/,
    /([\d.,]+)\s*€/,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(cleaned);
      if (parsed > 1000 && parsed < 2000000) {
        price = parsed;
        extraction_sources.price = 'regex';
        break;
      }
    }
  }

  // Extract Euro norm - Fleequid lists Euro standard
  const euroPatterns = [
    /(?:euro\s*norm|euro\s*standard|emission\s*class|emissioni)[:\s]*(euro\s*\d+[a-d]?)/i,
    /\*\*(?:Euro|Emission)[:\s]*\*\*\s*(Euro\s*\d+[a-d]?)/i,
    /\b(euro\s*[0-6][a-d]?)\b/i,
    /\b(EEV)\b/i,
  ];
  for (const pattern of euroPatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      euro_norm = match[1].replace(/\s+/g, ' ').trim();
      extraction_sources.euro_norm = 'regex';
      break;
    }
  }

  // Extract kW/power - Fleequid shows engine power
  const kwPatterns = [
    /(?:power|engine\s*power|leistung|potenza)[:\s]*(\d+)\s*kw/i,
    /\*\*(?:Power|kW)[:\s]*\*\*\s*(\d+)/i,
    /(\d+)\s*kw\b/i,
  ];
  for (const pattern of kwPatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const kwValue = parseInt(match[1]);
      if (kwValue > 50 && kwValue < 1000) {
        kw = kwValue;
        extraction_sources.kw = 'regex';
        break;
      }
    }
  }

  // Extract height - Fleequid may show vehicle dimensions
  const heightPatterns = [
    /(?:height|höhe|altezza)[:\s]*([\d.,]+)\s*(?:m|mt|meter)/i,
    /\*\*Height[:\s]*\*\*\s*([\d.,]+)/i,
    /\b([\d][.,]\d{1,2})\s*(?:m|mt)\b/i,
  ];
  for (const pattern of heightPatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const parsed = parseFloat(match[1].replace(',', '.'));
      if (parsed > 2 && parsed < 5) {
        height = parsed;
        extraction_sources.height = 'regex';
        break;
      }
    }
  }

  // Extract VIN - handle V.I.N.: format used by Fleequid
  const vinPatterns = [
    /V\.?I\.?N\.?[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bVIN[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bFIN[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bChassis[:\s#]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bTelaio[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    // Also match standalone 17-char VINs near VIN-related context
    /(?:vehicle\s*identification|chassis|frame)[^A-Z0-9]*([A-HJ-NPR-Z0-9]{17})\b/i,
  ];
  for (const pattern of vinPatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const potentialVin = match[1].toUpperCase();
      // Validate it has both letters and numbers (proper VIN format)
      if (/[A-Z]/.test(potentialVin) && /[0-9]/.test(potentialVin)) {
        vin = potentialVin;
        extraction_sources.vin = 'regex';
        break;
      }
    }
  }

  // Condition assessment - Fleequid auctions often have condition info
  if (/excellent|neuwertig|ottimo|very\s*good|sehr\s*gut|perfect/i.test(markdown)) {
    condition_rating = 9;
    extraction_sources.condition_rating = 'regex';
  } else if (/good\s*condition|gut|buono|satisfactory/i.test(markdown)) {
    condition_rating = 7;
    extraction_sources.condition_rating = 'regex';
  } else if (/fair|befriedigend|discreto|average|used/i.test(markdown)) {
    condition_rating = 5;
    extraction_sources.condition_rating = 'regex';
  } else if (/poor|damaged|beschädigt|danneggiato|needs\s*repair/i.test(markdown)) {
    condition_rating = 3;
    extraction_sources.condition_rating = 'regex';
  }

  // Service history inference
  if (/full\s*service|complete\s*service|scheckheft|documented|certified|manutenzione\s*completa/i.test(markdown)) {
    service_history_type = 'full';
    extraction_sources.service_history_type = 'regex';
  } else if (/service|maintenance|wartung|manutenzione/i.test(markdown)) {
    service_history_type = 'partial';
    extraction_sources.service_history_type = 'regex';
  }

  console.log('Fleequid regex extracted:', { make, model, year, mileage, price, kw, euro_norm, height, vin, condition_rating });
  
  return { 
    make, 
    model, 
    year, 
    mileage, 
    currency, 
    price, 
    vin, 
    service_history_type, 
    condition_rating, 
    source_url: url, 
    source: 'fleequid',
    euro_norm,
    kw,
    height,
    extraction_sources,
  };
}

// AI-enhanced extraction for incomplete data
async function enhanceWithAI(markdown: string, regexData: ScrapedBusData & { euro_norm?: string | null; kw?: number | null; height?: number | null }): Promise<ScrapedBusData & { euro_norm?: string | null; kw?: number | null; height?: number | null }> {
  const apiKey = Deno.env.get('LOVABLE_API_KEY');
  if (!apiKey) {
    console.log('LOVABLE_API_KEY not configured, skipping AI enhancement');
    return regexData;
  }

  // Check what's missing
  const missingFields: string[] = [];
  if (!regexData.vin) missingFields.push('VIN');
  if (!regexData.price) missingFields.push('price');
  if (!regexData.make) missingFields.push('make');
  if (!regexData.model) missingFields.push('model');
  if (!regexData.year) missingFields.push('year');
  if (!regexData.mileage) missingFields.push('mileage');

  if (missingFields.length === 0) {
    console.log('All critical fields extracted by regex, skipping AI');
    return regexData;
  }

  console.log('Using AI to extract missing fields:', missingFields.join(', '));

  // Truncate markdown but use more content for better extraction
  const truncatedMarkdown = markdown.substring(0, 15000);

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          {
            role: 'system',
            content: `You are a vehicle data extraction expert. Extract bus/coach vehicle information from listing content. Be precise and only return values you are confident about. For VIN, look for patterns like "V.I.N.:", "VIN:", "Chassis:", "Telaio:" followed by a 17-character alphanumeric code. For price, look for amounts in EUR/€. For mileage/kilometers, look for numbers followed by "km" or labeled as "Mileage", "Kilometers", "Km", "Chilometri", "Odometer" - values are typically between 50,000 and 2,000,000 km. Return null for fields you cannot find.`
          },
          {
            role: 'user',
            content: `Extract the following missing fields from this vehicle listing: ${missingFields.join(', ')}\n\nIMPORTANT: Look carefully for mileage/kilometers values - they often appear as "508,171 km" or similar formats with comma/period separators.\n\nListing content:\n${truncatedMarkdown}`
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'extract_vehicle_data',
              description: 'Extract vehicle data from listing',
              parameters: {
                type: 'object',
                properties: {
                  vin: { type: 'string', description: '17-character Vehicle Identification Number' },
                  make: { type: 'string', description: 'Vehicle manufacturer (e.g., NEOPLAN, Mercedes-Benz)' },
                  model: { type: 'string', description: 'Vehicle model name (e.g., Skyliner, Tourismo)' },
                  year: { type: 'number', description: 'Year of manufacture (1990-2030)' },
                  mileage: { type: 'number', description: 'Odometer reading in km' },
                  price: { type: 'number', description: 'Price in EUR' },
                  euro_norm: { type: 'string', description: 'Euro emission standard (e.g., Euro 6)' },
                  kw: { type: 'number', description: 'Engine power in kW' },
                  height: { type: 'number', description: 'Vehicle height in meters' },
                },
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'extract_vehicle_data' } }
      }),
    });

    if (!response.ok) {
      console.error('AI enhancement failed:', response.status);
      return regexData;
    }

    const result = await response.json();
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall?.function?.arguments) {
      const aiData = JSON.parse(toolCall.function.arguments);
      console.log('AI extracted:', aiData);

      // Merge AI data with regex data (regex takes priority for already-extracted fields)
      const enhanced = { ...regexData };
      const extractionSources: ExtractionSources = { ...regexData.extraction_sources };
      
      if (!enhanced.vin && aiData.vin && /^[A-HJ-NPR-Z0-9]{17}$/i.test(aiData.vin)) {
        enhanced.vin = aiData.vin.toUpperCase();
        extractionSources.vin = 'ai';
      }
      if (!enhanced.make && aiData.make) {
        enhanced.make = aiData.make;
        extractionSources.make = 'ai';
      }
      if (!enhanced.model && aiData.model) {
        // Filter out UI text from AI response too
        const uiTextPatterns = /\b(share|reference|bookmark|save|print|contact|request)\b/i;
        if (!uiTextPatterns.test(aiData.model)) {
          enhanced.model = aiData.model;
          extractionSources.model = 'ai';
        }
      }
      if (!enhanced.year && aiData.year && aiData.year >= 1990 && aiData.year <= 2030) {
        enhanced.year = aiData.year;
        extractionSources.year = 'ai';
      }
      if (!enhanced.mileage && aiData.mileage && aiData.mileage > 1000) {
        enhanced.mileage = aiData.mileage;
        extractionSources.mileage = 'ai';
      }
      if (!enhanced.price && aiData.price && aiData.price > 1000) {
        enhanced.price = aiData.price;
        extractionSources.price = 'ai';
      }
      if (!enhanced.euro_norm && aiData.euro_norm) {
        enhanced.euro_norm = aiData.euro_norm;
        extractionSources.euro_norm = 'ai';
      }
      if (!enhanced.kw && aiData.kw && aiData.kw > 50) {
        enhanced.kw = aiData.kw;
        extractionSources.kw = 'ai';
      }
      if (!enhanced.height && aiData.height && aiData.height > 2) {
        enhanced.height = aiData.height;
        extractionSources.height = 'ai';
      }

      enhanced.extraction_sources = extractionSources;
      console.log('Enhanced result:', enhanced);
      return enhanced;
    }
  } catch (error) {
    console.error('AI enhancement error:', error);
  }

  return regexData;
}

function parseRBAuctionMarkdown(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing RB Auction (Ritchie Bros) markdown content...');
  
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;

  // RB Auction titles follow: "YYYY Make Model Details - Bus"
  // e.g., "2012 Mercedes-Benz Vito 9 Seat Bus (Inoperable)"
  const titleMatch = markdown.match(/(?:^|\n)#{1,4}\s*\[?(\d{4})\s+([A-Za-z-]+(?:\s+[A-Za-z-]+)?)\s+(.+?)(?:\s*-\s*Bus|\s*\])/m);
  if (titleMatch) {
    year = parseInt(titleMatch[1]);
    make = titleMatch[2].trim();
    model = titleMatch[3].replace(/\s*\(.*?\)\s*/g, '').replace(/\d+\s*(?:seat|passenger)/i, '').trim();
  }

  // Fallback: extract from URL slug e.g., /2012-mercedes-benz-vito-9-seat-bus-
  if (!make) {
    const urlMatch = url.match(/\/(\d{4})-([a-z-]+?)\/\d+/i);
    if (urlMatch) {
      year = parseInt(urlMatch[1]);
      const slug = urlMatch[2].replace(/-/g, ' ');
      const knownMakes = ['mercedes benz', 'man', 'volvo', 'scania', 'iveco', 'setra', 'neoplan', 'renault', 'fiat', 'ford', 'vdl', 'van hool'];
      for (const km of knownMakes) {
        if (slug.toLowerCase().startsWith(km)) {
          make = km.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
          if (make === 'Mercedes Benz') make = 'Mercedes-Benz';
          model = slug.substring(km.length).trim().split(' ').slice(0, 3).join(' ');
          // Clean model: remove "seat bus", "passenger bus", etc.
          model = model.replace(/\b\d+\s*seat\b/i, '').replace(/\bbus\b/i, '').replace(/\binoperable\b/i, '').trim();
          if (model) model = model.charAt(0).toUpperCase() + model.slice(1);
          break;
        }
      }
    }
  }

  // Mileage: RB Auction shows "118,088 mi" or "xxx km"
  const mileagePatterns = [
    /([\d,]+)\s*mi\b/i,
    /([\d,]+)\s*km\b/i,
  ];
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/,/g, '');
      let parsed = parseInt(cleaned);
      if (parsed > 0 && parsed < 2000000) {
        // Convert miles to km if needed
        if (pattern.source.includes('mi')) {
          parsed = Math.round(parsed * 1.60934);
        }
        mileage = parsed;
        break;
      }
    }
  }

  // Price: RB Auction shows sold prices (may require login)
  const pricePatterns = [
    /(?:sold|hammer|final|winning)\s*(?:price)?[:\s]*([\d,.']+)\s*(?:€|EUR)/i,
    /€\s*([\d,.']+)/,
    /([\d,.]+)\s*€/,
  ];
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].replace(/[,.']/g, '');
      const parsed = parseInt(cleaned);
      if (parsed > 500 && parsed < 1000000) {
        price = parsed;
        break;
      }
    }
  }

  // Seats/passengers from title
  const seatsMatch = markdown.match(/(\d+)\s*(?:passenger|seat)/i);
  
  // VIN / Serial number
  const vinMatch = markdown.match(/(?:serial|VIN|chassis)[:\s#]*([A-HJ-NPR-Z0-9]{17})/i);
  if (vinMatch) {
    vin = vinMatch[1].toUpperCase();
  }

  // Condition: check for "inoperable" or other condition indicators
  if (/inoperable|not\s*running|non[\s-]*runner/i.test(markdown)) {
    condition_rating = 2;
  } else if (/good\s*condition|running/i.test(markdown)) {
    condition_rating = 6;
  }

  // Location/country
  const locationMatch = markdown.match(/([A-Z]{3})\s*$/m); // e.g., "NLD", "ITA", "ESP"

  console.log('RB Auction extracted:', { make, model, year, mileage, price, vin, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source: 'rbauction' };
}

function parseMarkdownContent(markdown: string, url: string): ScrapedBusData {
  console.log('Parsing markdown content from Firecrawl...');
  
  const urlLower = url.toLowerCase();
  
  // Use specialized parsers based on URL
  if (urlLower.includes('fleequid.com')) {
    return parseFleequidMarkdown(markdown, url);
  }
  if (urlLower.includes('mobile.de')) {
    return parseMobileDeMarkdown(markdown, url);
  }
  if (urlLower.includes('autoscout24')) {
    return parseAutoScout24Markdown(markdown, url);
  }
  if (urlLower.includes('truckscout24')) {
    return parseTruckScout24Markdown(markdown, url);
  }
  if (urlLower.includes('autoline')) {
    return parseAutolineMarkdown(markdown, url);
  }
  if (urlLower.includes('rbauction')) {
    return parseRBAuctionMarkdown(markdown, url);
  }
  
  const lines = markdown.split('\n').filter(l => l.trim());
  let make: string | null = null;
  let model: string | null = null;
  let year: number | null = null;
  let mileage: number | null = null;
  let price: number | null = null;
  let currency = 'EUR';
  let vin: string | null = null;
  let service_history_type: string | null = null;
  let condition_rating: number | null = null;
  
  // First try to extract make/model from URL (most reliable for vehicle listings)
  const urlData = extractMakeModelFromUrl(url);
  make = urlData.make;
  model = urlData.model;
  
  // Find title - look for any heading that might contain vehicle info
  const skipPatterns = /search|menu|navigation|login|register|sign|cookie|accept|datenschutz|impressum/i;
  const knownMakes = ['mercedes', 'man', 'volvo', 'scania', 'iveco', 'setra', 'neoplan', 'volkswagen', 'vw', 'ford', 'renault', 'daf', 'bus', 'coach', 'tourismo', 'citaro'];
  
  for (const line of lines) {
    if (line.startsWith('#') && !skipPatterns.test(line)) {
      const lineLower = line.toLowerCase();
      const hasVehicleKeyword = knownMakes.some(m => lineLower.includes(m));
      if (hasVehicleKeyword || line.match(/\d{4}/)) { // Has year or known make
        const title = line.replace(/^#+\s*/, '').trim();
        const titleParts = title.split(/[\s,]+/).filter(Boolean);
        
        if (!make && titleParts.length >= 1) {
          make = titleParts[0];
        }
        if (!model && titleParts.length >= 2) {
          model = titleParts.slice(1, 4).join(' ');
        }
        break;
      }
    }
  }
  
  // Search for year - prefer 4-digit years in reasonable range (1990-2030)
  const yearMatches = markdown.match(/\b(199\d|20[0-2]\d)\b/g) || [];
  if (yearMatches.length > 0) {
    const yearContext = markdown.match(/(?:year|baujahr|registration|erstzulassung)[:\s/]*(?:\d{1,2}\/)?(\b(?:199\d|20[0-2]\d)\b)/i);
    if (yearContext && yearContext[1]) {
      year = parseInt(yearContext[1]);
    } else if (yearMatches[0]) {
      year = parseInt(yearMatches[0]);
    }
  }
  
  // Search for mileage patterns
  const mileagePatterns = [
    /(\d{1,3}[.,]?\d{3})\s*(km|kilometer|kilometres?)\b/i,
    /mileage[:\s]*(\d{1,3}[.,]?\d{3})/i,
    /kilometerstand[:\s]*(\d{1,3}[.,]?\d{3})/i,
    /odometer[:\s]*(\d{1,3}[.,]?\d{3})/i,
    /laufleistung[:\s]*(\d{1,3}[.,]?\d{3})/i,
  ];
  
  for (const pattern of mileagePatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const extracted = extractMileage(match[1]);
      if (extracted && extracted > 1000 && extracted < 2000000) {
        mileage = extracted;
        break;
      }
    }
  }
  
  // Search for price patterns
  const pricePatterns = [
    /(?:price|preis)[:\s]*([\d.,]+)\s*€?/i,
    /([\d.,]+)\s*€/,
    /€\s*([\d.,]+)/,
    /\$\s*([\d.,]+)/,
    /£\s*([\d.,]+)/,
  ];
  
  for (const pattern of pricePatterns) {
    const match = markdown.match(pattern);
    if (match) {
      const cleaned = match[1].replace(/\./g, '').replace(',', '.');
      const extracted = parseFloat(cleaned);
      if (extracted && extracted > 1000 && extracted < 1000000) {
        price = extracted;
        const fullMatch = match[0];
        if (fullMatch.includes('$')) currency = 'USD';
        else if (fullMatch.includes('£')) currency = 'GBP';
        else currency = 'EUR';
        break;
      }
    }
  }
  
  // Extract VIN
  const vinPatterns = [
    /\bVIN[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bFIN[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bFahrgestellnummer[:\s]*([A-HJ-NPR-Z0-9]{17})\b/i,
    /\bChassis[:\s#]*([A-HJ-NPR-Z0-9]{17})\b/i,
  ];
  
  for (const pattern of vinPatterns) {
    const match = markdown.match(pattern);
    if (match && match[1]) {
      const potentialVin = match[1].toUpperCase();
      if (/[A-Z]/.test(potentialVin) && /[0-9]/.test(potentialVin)) {
        vin = potentialVin;
        break;
      }
    }
  }
  
  // Extract service history type - include German compound word
  if (/scheckheftgepflegt|scheckheft\s*gepflegt|full\s*service\s*history|vollständige?\s*wartung|complete\s*maintenance/i.test(markdown)) {
    service_history_type = 'full';
  } else if (/partial\s*service|teilweise\s*wartung|some\s*service|einige\s*wartung/i.test(markdown)) {
    service_history_type = 'partial';
  } else if (/no\s*service\s*history|keine\s*wartung|unknown\s*history|unbekannt/i.test(markdown)) {
    service_history_type = 'none';
  } else if (/service|wartung|maintenance|inspection|inspektion|tüv|hauptuntersuchung/i.test(markdown)) {
    service_history_type = 'partial';
  }
  
  // Extract condition rating
  const conditionPatterns = [
    { pattern: /\b(excellent|ausgezeichnet|perfect|perfekt|like\s*new|neuwertig|mint|top\s*zustand)\b/i, rating: 9 },
    { pattern: /\b(very\s*good|sehr\s*gut|great|prima)\b/i, rating: 8 },
    { pattern: /\b(good|gut|well\s*maintained|gepflegt)\b/i, rating: 7 },
    { pattern: /\b(fair|befriedigend|acceptable|akzeptabel|average|durchschnitt)\b/i, rating: 5 },
    { pattern: /\b(poor|schlecht|needs\s*work|reparaturbedürftig)\b/i, rating: 3 },
    { pattern: /\b(salvage|defekt|not\s*running|fahruntauglich|scrap|schrott)\b/i, rating: 1 },
  ];
  
  for (const { pattern, rating } of conditionPatterns) {
    if (pattern.test(markdown)) {
      condition_rating = rating;
      break;
    }
  }
  
  // Determine source from URL
  let source = 'firecrawl';
  if (url.toLowerCase().includes('autoline')) source = 'autoline';
  else if (url.toLowerCase().includes('truckscout24')) source = 'truckscout24';
  else if (url.toLowerCase().includes('agorastore')) source = 'agorastore';
  else if (url.toLowerCase().includes('mobile.de')) source = 'mobile.de';
  
  console.log('Extracted data:', { make, model, year, mileage, price, currency, vin, service_history_type, condition_rating });
  
  return { make, model, year, mileage, currency, price, vin, service_history_type, condition_rating, source_url: url, source };
}

// Build Firecrawl actions for RB Auction authentication
function getRBAuctionLoginActions(email: string, password: string): any[] {
  return [
    { type: 'wait', milliseconds: 2000 },
    // Click login/sign-in button if visible
    { type: 'click', selector: 'a[href*="login"], a[href*="signin"], button[data-testid="login"], .login-btn, [class*="sign-in"], [class*="login"]' },
    { type: 'wait', milliseconds: 2000 },
    // Fill email
    { type: 'fill', selector: 'input[type="email"], input[name="email"], input[name="username"], input[id*="email"], input[id*="username"]', value: email },
    { type: 'wait', milliseconds: 500 },
    // Fill password
    { type: 'fill', selector: 'input[type="password"], input[name="password"], input[id*="password"]', value: password },
    { type: 'wait', milliseconds: 500 },
    // Submit
    { type: 'click', selector: 'button[type="submit"], input[type="submit"], button[class*="login"], button[class*="sign"]' },
    { type: 'wait', milliseconds: 3000 },
  ];
}

async function scrapeWithFirecrawl(url: string, forceAI = false): Promise<{ success: boolean; data?: ScrapedBusData; error?: string }> {
  const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
  
  if (!apiKey) {
    console.log('Firecrawl API key not configured, skipping...');
    return { success: false, error: 'Firecrawl not configured' };
  }
  
  console.log('Attempting scrape with Firecrawl...');

  // Check if this is an RB Auction URL and we have credentials
  const isRBAuction = url.toLowerCase().includes('rbauction');
  const rbEmail = Deno.env.get('RBAUCTION_EMAIL');
  const rbPassword = Deno.env.get('RBAUCTION_PASSWORD');
  const useRBAuth = isRBAuction && rbEmail && rbPassword;

  if (useRBAuth) {
    console.log('RB Auction URL detected — using authenticated scraping with stored credentials');
  }

  const scrapeOptions: any = {
    url,
    formats: ['markdown', 'links'],
    onlyMainContent: true,
    waitFor: useRBAuth ? 5000 : 2000,
  };

  // Add login actions for RB Auction
  if (useRBAuth) {
    scrapeOptions.actions = getRBAuctionLoginActions(rbEmail!, rbPassword!);
  }
  
  try {
    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(scrapeOptions),
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      console.error('Firecrawl API error:', result);
      return { success: false, error: result.error || `Firecrawl request failed: ${response.status}` };
    }
    
    if (!result.success) {
      console.error('Firecrawl scrape failed:', result);
      return { success: false, error: result.error || 'Firecrawl scrape failed' };
    }
    
    const markdown = result.data?.markdown || result.markdown || '';
    
    if (!markdown || markdown.length < 100) {
      console.warn('Firecrawl returned insufficient content');
      return { success: false, error: 'Insufficient content scraped' };
    }
    
    console.log('Firecrawl scraped markdown length:', markdown.length);
    
    let data = parseMarkdownContent(markdown, url);
    
    // Extract hero image from markdown if not already captured
    if (!data.image_url) {
      // Try markdown image syntax
      const imgMatch = markdown.match(/!\[[^\]]*\]\((https?:\/\/[^\s)]+\.(?:jpg|jpeg|png|webp)[^\s)]*)\)/i);
      if (imgMatch) {
        data.image_url = imgMatch[1];
      }
      // Fallback: try links array from Firecrawl response
      const links = result.data?.links || [];
      if (!data.image_url && Array.isArray(links)) {
        const imageLink = links.find((l: string) => /\.(jpg|jpeg|png|webp)/i.test(l) && !/logo|icon|favicon|banner|header/i.test(l));
        if (imageLink) data.image_url = imageLink;
      }
    }
    
    // Extract extended features from markdown
    if (!data.seats) {
      const seatsMatch = markdown.match(/(\d{1,3})\s*(?:seats|seater|places|Sitze|sièges|posti)/i);
      if (seatsMatch) data.seats = parseInt(seatsMatch[1]);
    }
    if (data.ac === undefined || data.ac === null) {
      data.ac = /\b(?:air\s*condition|a\/c|klimaanlage|climatisation|aria\s*condizionata|AC)\b/i.test(markdown);
    }
    if (data.toilet === undefined || data.toilet === null) {
      data.toilet = /\b(?:toilet|wc|restroom|toilette)\b/i.test(markdown);
    }
    if (data.wifi === undefined || data.wifi === null) {
      data.wifi = /\b(?:wi-?fi|wlan|internet|wireless)\b/i.test(markdown);
    }
    if (!data.fuel_type) {
      const fuelMatch = markdown.match(/\b(diesel|electric|hybrid|cng|lpg|petrol|benzin|gasoil)\b/i);
      if (fuelMatch) data.fuel_type = fuelMatch[1].toLowerCase();
    }
    if (!data.gearbox_type) {
      const gearMatch = markdown.match(/\b(automatic|manual|semi-?auto|automatik|schaltgetriebe)\b/i);
      if (gearMatch) data.gearbox_type = gearMatch[1].toLowerCase();
    }
    
    // Check if critical fields are missing and AI enhancement is warranted
    const isFleequid = url.toLowerCase().includes('fleequid.com');
    const hasCriticalMissing = !data.vin || !data.price || !data.make || !data.model;
    
    if ((isFleequid && hasCriticalMissing) || forceAI) {
      console.log('Critical fields missing, attempting AI enhancement...');
      const enhanced = await enhanceWithAI(markdown, data as ScrapedBusData & { euro_norm?: string | null; kw?: number | null; height?: number | null });
      data = enhanced;
    }
    
    const hasData = data.make || data.model || data.year || data.mileage || data.price;
    
    if (!hasData) {
      return { success: false, error: 'Could not extract bus data from scraped content' };
    }
    
    console.log('Firecrawl scrape successful:', data);
    return { success: true, data };
    
  } catch (error) {
    console.error('Firecrawl error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Firecrawl request failed' };
  }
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
  
  return { make, model, year, mileage, currency, price, vin: null, service_history_type: null, condition_rating: null, source_url: url, source: 'autoline' };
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
  
  return { make, model, year, mileage, currency, price, vin: null, service_history_type: null, condition_rating: null, source_url: url, source: 'truckscout24' };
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
  
  return { make, model, year, mileage, currency, price, vin: null, service_history_type: null, condition_rating: null, source_url: url, source: 'agorastore' };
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
  
  return { make, model, year, mileage, currency, price, vin: null, service_history_type: null, condition_rating: null, source_url: url, source: 'generic' };
}

async function scrapeDirectly(url: string): Promise<{ success: boolean; data?: ScrapedBusData; error?: string; anti_bot_detected?: boolean }> {
  console.log('Attempting direct fetch...');
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      }
    });

    if (!response.ok) {
      console.error('Direct fetch failed:', response.status, response.statusText);
      return { 
        success: false, 
        error: `Failed to fetch page: ${response.status} ${response.statusText}`,
        anti_bot_detected: response.status === 403 || response.status === 429
      };
    }

    const html = await response.text();
    console.log('Received HTML length:', html.length);
    
    const lowerHtml = html.toLowerCase();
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
      console.warn('Anti-bot protection detected in direct fetch');
      return { success: false, error: 'Anti-bot protection detected', anti_bot_detected: true };
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');
    
    if (!doc) {
      return { success: false, error: 'Failed to parse HTML' };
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

    const hasData = data.make || data.model || data.year || data.mileage || data.price;
    
    if (!hasData) {
      return { success: false, error: 'Could not extract bus data from this page' };
    }

    return { success: true, data };
    
  } catch (error) {
    console.error('Direct fetch error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Direct fetch failed' };
  }
}

// Allowed domains for scraping (whitelist to prevent SSRF)
const ALLOWED_DOMAINS = [
  'mobile.de',
  'autoscout24.com',
  'autoscout24.de',
  'autoscout24.at',
  'autoscout24.ch',
  'autoscout24.be',
  'autoscout24.nl',
  'autoscout24.it',
  'autoscout24.fr',
  'autoscout24.es',
  'truckscout24.com',
  'truckscout24.de',
  'autoline-eu.com',
  'autoline-eu.de',
  'autoline.info',
  'agorastore.fr',
  'fleequid.com',
  'rbauction.eu',
  'rbauction.com',
];

function isAllowedDomain(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.toLowerCase();
    
    // Check if hostname ends with any allowed domain
    return ALLOWED_DOMAINS.some(domain => 
      hostname === domain || hostname.endsWith('.' + domain)
    );
  } catch {
    return false;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url, forceAI } = await req.json();
    
    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate URL format
    if (typeof url !== 'string' || url.length > 2000) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid URL format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Security: Validate against allowed domains to prevent SSRF
    if (!isAllowedDomain(url)) {
      console.warn('Blocked request to non-whitelisted domain:', url);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'URL domain not allowed. Only vehicle listing sites are supported.' 
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Fetching URL:', url);
    
    // Try Firecrawl first (more reliable for anti-bot protected sites)
    const firecrawlResult = await scrapeWithFirecrawl(url, forceAI);
    
    if (firecrawlResult.success && firecrawlResult.data) {
      console.log('Firecrawl scrape successful:', firecrawlResult.data);
      return new Response(
        JSON.stringify({ success: true, data: firecrawlResult.data, method: 'firecrawl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log('Firecrawl failed, falling back to direct fetch...', firecrawlResult.error);
    
    // Fallback to direct fetch
    const directResult = await scrapeDirectly(url);
    
    if (directResult.success && directResult.data) {
      console.log('Direct scrape successful:', directResult.data);
      return new Response(
        JSON.stringify({ success: true, data: directResult.data, method: 'direct' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Both methods failed
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: directResult.error || firecrawlResult.error || 'Could not extract bus data from this page',
        anti_bot_detected: directResult.anti_bot_detected
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
