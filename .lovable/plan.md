

# Speed Up Stock Images: Web Search First, AI Fallback

## Overview
Instead of always generating images with AI (slow, expensive, uses credits), the system will first search the web for a real photo of the bus make/model using Firecrawl's image search. Only if no suitable image is found will it fall back to AI generation.

## How It Works

```text
Request: "Mercedes-Benz Citaro 2013"
        |
        v
  [1] Web Image Search (Firecrawl)
  Search: "Mercedes-Benz Citaro 2013 bus exterior photo"
        |
   Found image URL?
      /        \
    Yes          No
     |            |
  Download &    [2] AI Generation
  upload to     (existing Gemini flow)
  storage           |
     |          Upload to storage
     v              v
  Update valuation_logs with image_url
```

## Technical Changes

### 1. Update Edge Function: `supabase/functions/generate-stock-image/index.ts`

Add a new Phase 1 before the existing AI generation:

- **Phase 1 -- Web Search**: Use Firecrawl's search API (`/v1/search`) with a query like `"{make} {model} {year} bus exterior photo"` and `scrapeOptions: { formats: ['links'] }`. Parse the search results for image URLs (look for `.jpg`, `.png`, `.webp` in result URLs or extract from page content).
- If a valid image URL is found, fetch the image bytes, upload to storage under `stock/` prefix, and return -- skipping AI entirely.
- **Phase 2 -- AI Fallback**: If Firecrawl returns no usable images (no results, no image URLs, or fetch fails), proceed with the existing Gemini image generation flow unchanged.

Key implementation details:
- Use `FIRECRAWL_API_KEY` (already configured) to call `https://api.firecrawl.dev/v1/search`
- Search query: `"{year} {make} {model} bus coach exterior"` with `limit: 5`
- Filter results for direct image URLs ending in common image extensions
- If a candidate URL is found, fetch it and verify `content-type` starts with `image/`
- Download, upload to storage, and update the valuation record -- same as current AI flow
- The response will include `source: 'web_search'` vs `source: 'ai_generated'` so the UI can distinguish

### 2. No Frontend Changes Required

The existing UI already handles stock images via the `image_url` field. The only difference is the image will be a real photo found online rather than an AI-generated one. The response payload adds a `source` field for transparency but no UI changes are needed.

### 3. No Database Changes Required

The `image_url` column on `valuation_logs` stores the public URL regardless of source.

## Performance Benefit

- **Firecrawl search**: ~1-3 seconds per image
- **AI generation**: ~10-30 seconds per image
- For a batch of 100 missing images, this could reduce total time from ~30 minutes to ~3-5 minutes for most records (assuming web search succeeds for the majority of common bus makes/models)

## Edge Cases

- If Firecrawl API key is missing, skip straight to AI (graceful degradation)
- If search returns no results or image fetch fails, fall through to AI seamlessly
- Rate limits on Firecrawl are handled by catching errors and falling through to AI
