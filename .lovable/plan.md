

# Fix Stock Image Generation to Resume from Missing Images

## Problem
When the stock image generation runs in Model Hub > Recalculate, it fetches **all** valuation_logs records (even those with images) and filters client-side. If the process is interrupted (rate limit, error, timeout) and restarted, it re-fetches everything from scratch. More critically, records that received images during a previous partial run are not excluded because the initial fetch happened before those updates.

## Solution
Modify `batchGenerateStockImages` to query **only records missing images** directly from the database using a `.is('image_url', null)` filter. This ensures:
1. Restarts automatically skip already-completed records
2. Fewer rows are transferred over the network
3. Progress counts accurately reflect remaining work

## Technical Changes

### File: `src/lib/valuation-engine/stock-images.ts`

1. Add `.is('image_url', null)` filter to the database query so only records without images are fetched
2. Remove the client-side `needsImage` filter since the query already handles it
3. Simplify the result logic accordingly

The query changes from:
```sql
SELECT id, image_url, buses(make, model, year) FROM valuation_logs ORDER BY created_at DESC
-- then filter in JS: records.filter(r => !r.image_url)
```

To:
```sql
SELECT id, image_url, buses(make, model, year) FROM valuation_logs WHERE image_url IS NULL ORDER BY created_at DESC
```

This is a minimal, targeted change -- only the query filter and the removal of the now-redundant client-side filter.

