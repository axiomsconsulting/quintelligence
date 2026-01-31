import { useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Copy, CheckCircle, ChevronDown, Globe, Server, Info } from 'lucide-react';
import { useBranding } from '@/contexts/BrandingContext';

const API_BASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface BrandedApiEndpointProps {
  endpoint?: string;
  showTechnicalDetails?: boolean;
}

export function BrandedApiEndpoint({ 
  endpoint = 'valuate-bus', 
  showTechnicalDetails = true 
}: BrandedApiEndpointProps) {
  const { branding } = useBranding();
  const [copied, setCopied] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const actualUrl = `${API_BASE_URL}/functions/v1/${endpoint}`;
  const brandedUrl = branding?.api_display_url 
    ? `${branding.api_display_url}/v1/${endpoint}`
    : null;

  const displayUrl = brandedUrl || actualUrl;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Globe className="h-5 w-5 text-primary" />
            API Endpoint
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            Production
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Primary Branded URL */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 p-3 rounded-lg bg-sidebar border font-mono text-sm">
            <span className="flex-1 break-all">{displayUrl}</span>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => handleCopy(displayUrl, 'branded')}
            >
              {copied === 'branded' ? (
                <CheckCircle className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Technical Details (Collapsible) */}
        {showTechnicalDetails && brandedUrl && (
          <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Server className="h-4 w-4" />
                  Technical Details
                </span>
                <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <Alert className="border-muted">
                <Info className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  API requests should use the direct backend URL below. The branded URL above is for documentation purposes.
                </AlertDescription>
              </Alert>
              
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground font-medium">Direct Backend URL:</p>
                <div className="flex items-center gap-2 p-2 rounded bg-muted/50 border font-mono text-xs">
                  <span className="flex-1 break-all text-muted-foreground">{actualUrl}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 h-7 w-7"
                    onClick={() => handleCopy(actualUrl, 'actual')}
                  >
                    {copied === 'actual' ? (
                      <CheckCircle className="h-3 w-3 text-green-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Show info when no branded URL is configured */}
        {!brandedUrl && (
          <p className="text-xs text-muted-foreground">
            Configure a branded API URL in Settings → Branding to display a custom endpoint.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
