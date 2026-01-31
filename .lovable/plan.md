
# Plan: Branded API URL Display for API Documentation

## Overview
Implement a professional branded API URL display in the API documentation that shows a user-friendly endpoint (e.g., `https://api.fleequid.decisioning.uk/v1/valuate-bus`) while clarifying that the actual backend URL is used for requests. This provides a cleaner developer experience without requiring any infrastructure changes.

## Current State
- The API documentation at `/api-docs` displays raw backend URLs like `https://pxptwiyivqebqpkrakvw.supabase.co/functions/v1/valuate-bus`
- This URL appears in:
  - `ApiTester.tsx` - code examples (cURL, JavaScript, Python)
  - `ApiDocumentation.tsx` - documentation examples and code snippets
- The branding context already exists for customizing app appearance

## Solution Design

### Approach: Branded Display with Backend Explanation
Create a visually prominent "Branded Endpoint" display at the top of the API documentation that shows a cleaner URL format, with a collapsible section explaining that requests should use the actual backend URL. This provides a professional appearance while being transparent about the technical implementation.

### Visual Design
```text
+----------------------------------------------------------+
|  API Endpoint                                             |
|  ========================================================|
|                                                          |
|  https://api.decisioning.uk/v1/valuate-bus              |
|  [Copy]                                                  |
|                                                          |
|  ▼ Technical Details                                     |
|  --------------------------------------------------------|
|  Actual endpoint (for API calls):                        |
|  https://pxptwiyivqebqpkrakvw.supabase.co/...           |
|  [Copy]                                                  |
+----------------------------------------------------------+
```

## Implementation Tasks

### 1. Add API URL Configuration to Branding Settings
**File:** Database migration

Add a new column `api_display_url` to the `branding_settings` table to allow admins to configure the branded API URL (e.g., `https://api.decisioning.uk`).

### 2. Update BrandingContext
**File:** `src/contexts/BrandingContext.tsx`

Add the new `api_display_url` field to the `BrandingSettings` interface so it's available throughout the app.

### 3. Create BrandedApiEndpoint Component
**File:** `src/components/docs/BrandedApiEndpoint.tsx` (new)

Create a reusable component that displays:
- Primary branded URL (large, prominent)
- Copy button for branded URL
- Collapsible "Technical Details" section showing actual backend URL
- Info alert explaining that both URLs work (if proxy is implemented) or actual URL must be used
- Visual indicator (badge) showing "Production Endpoint"

### 4. Update API Documentation Page
**File:** `src/pages/ApiDocumentation.tsx`

- Import and display `BrandedApiEndpoint` at the top of the page
- Update the Quick Start alert to reference the branded URL
- Keep existing code examples using the actual backend URL (with explanatory note)

### 5. Update ApiTester Component
**File:** `src/components/docs/ApiTester.tsx`

- Add branded URL display at the top of the tester
- Show both branded and actual URLs with clear labeling
- Update code snippet generators to include comments explaining the URL mapping:
  ```javascript
  // API Endpoint: https://api.decisioning.uk/v1/valuate-bus
  // Direct URL: https://pxptwiyivqebqpkrakvw.supabase.co/functions/v1/valuate-bus
  const response = await fetch(DIRECT_URL, {...});
  ```

### 6. Add Branding Settings UI
**File:** `src/components/settings/BrandingSettings.tsx`

Add a new section under "Branding Settings" for API branding:
- Input field for "Branded API URL" (e.g., `https://api.decisioning.uk`)
- Preview of how it will appear
- Helper text explaining this is for documentation display only

## Technical Details

### Database Migration SQL
```sql
ALTER TABLE public.branding_settings 
ADD COLUMN api_display_url TEXT DEFAULT NULL;

COMMENT ON COLUMN public.branding_settings.api_display_url IS 
  'Branded API URL displayed in documentation (e.g., https://api.company.com)';
```

### URL Formatting Logic
The component will intelligently format URLs:
- If `api_display_url` is set: `{api_display_url}/v1/valuate-bus`
- Fallback: Show actual backend URL
- Always show actual backend URL in technical details

### Component Props
```typescript
interface BrandedApiEndpointProps {
  endpoint?: string; // e.g., "valuate-bus"
  showTechnicalDetails?: boolean;
}
```

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| Database migration | Create | Add `api_display_url` column |
| `src/contexts/BrandingContext.tsx` | Modify | Add `api_display_url` to interface |
| `src/components/docs/BrandedApiEndpoint.tsx` | Create | New branded URL display component |
| `src/pages/ApiDocumentation.tsx` | Modify | Add branded endpoint section |
| `src/components/docs/ApiTester.tsx` | Modify | Update URL display and code examples |
| `src/components/settings/BrandingSettings.tsx` | Modify | Add API URL configuration field |

## User Experience
1. Admins configure their branded API URL in Settings → Branding
2. API documentation displays the professional branded URL prominently
3. Developers can copy either URL, with clear explanation of usage
4. Code examples include helpful comments about the URL mapping
