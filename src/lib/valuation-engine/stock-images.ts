/**
 * Batch stock image generation utility.
 * Generates AI stock images for valuations that lack a real image.
 */

import { supabase } from "@/integrations/supabase/client";

interface StockImageProgress {
  processed: number;
  total: number;
  generated: number;
  skipped: number;
  errors: number;
}

interface StockImageResult {
  total: number;
  generated: number;
  skipped: number;
  errors: number;
}

/**
 * Generate stock images for all valuation_logs records that have no image_url.
 * Calls the generate-stock-image edge function for each.
 */
export async function batchGenerateStockImages(
  onProgress?: (progress: StockImageProgress) => void
): Promise<StockImageResult> {
  // Fetch ALL records using recursive batch fetching to bypass 1000-row limit
  const allRecords: { id: string; image_url: string | null; buses: any }[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data: batch, error: batchError } = await supabase
      .from('valuation_logs')
      .select('id, image_url, buses(make, model, year)')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);

    if (batchError) throw new Error(`Failed to fetch records: ${batchError.message}`);
    if (!batch || batch.length === 0) break;
    allRecords.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  const records = allRecords;

  if (!records || records.length === 0) {
    return { total: 0, generated: 0, skipped: 0, errors: 0 };
  }

  // Filter to records without images or with stock images that could be regenerated
  const needsImage = records.filter(r => !r.image_url);
  const total = needsImage.length;

  if (total === 0) {
    return { total: records.length, generated: 0, skipped: records.length, errors: 0 };
  }

  let generated = 0;
  let skipped = 0;
  let errors = 0;

  // Process sequentially to avoid overloading the AI gateway
  for (let i = 0; i < needsImage.length; i++) {
    const record = needsImage[i];
    const bus = record.buses as { make: string; model: string; year: number } | null;

    if (!bus?.make || !bus?.model) {
      skipped++;
      onProgress?.({ processed: i + 1, total, generated, skipped, errors });
      continue;
    }

    try {
      const { error: fnError } = await supabase.functions.invoke('generate-stock-image', {
        body: {
          make: bus.make,
          model: bus.model,
          year: bus.year,
          valuation_id: record.id,
        },
      });

      if (fnError) {
        console.error(`Stock image error for ${record.id}:`, fnError);
        errors++;
      } else {
        generated++;
      }
    } catch (err) {
      console.error(`Stock image error for ${record.id}:`, err);
      errors++;
    }

    onProgress?.({ processed: i + 1, total, generated, skipped, errors });
  }

  return { total, generated, skipped, errors };
}
