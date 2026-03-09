import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Share2, Copy, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface ShareValuationButtonProps {
  valuationId: string;
}

export function ShareValuationButton({ valuationId }: ShareValuationButtonProps) {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  // Check for existing share link
  const { data: existingLink, refetch } = useQuery({
    queryKey: ["share-link", valuationId],
    queryFn: async () => {
      const { data } = await supabase
        .from("valuation_share_links")
        .select("share_token")
        .eq("valuation_id", valuationId)
        .eq("created_by", user!.id)
        .eq("is_active", true)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const createLink = useMutation({
    mutationFn: async () => {
      if (existingLink) return existingLink.share_token;

      const { data, error } = await supabase
        .from("valuation_share_links")
        .insert({ valuation_id: valuationId, created_by: user!.id })
        .select("share_token")
        .single();

      if (error) throw error;
      return data.share_token;
    },
    onSuccess: async (token) => {
      await refetch();
      await copyToClipboard(token);
    },
    onError: (e) => toast.error("Failed to create share link: " + e.message),
  });

  const getShareOrigin = () => {
    const origin = window.location.origin;
    // Preview URLs require Lovable project access — use published domain instead
    if (origin.includes('.lovableproject.com') || origin.includes('-preview--')) {
      return 'https://quintelligence.lovable.app';
    }
    return origin;
  };

  const copyToClipboard = async (token: string) => {
    const url = `${getShareOrigin()}/shared/${token}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Share link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const shareUrl = existingLink
    ? `${window.location.origin}/shared/${existingLink.share_token}`
    : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Share2 className="w-4 h-4" />
          Share
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-3">
          <div>
            <h4 className="font-medium text-sm">Share Valuation</h4>
            <p className="text-xs text-muted-foreground">
              Generate a read-only link for anyone to view this report.
            </p>
          </div>

          {shareUrl ? (
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 text-xs bg-muted px-2 py-1.5 rounded border truncate"
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => copyToClipboard(existingLink!.share_token)}
                className="shrink-0"
              >
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              className="w-full gap-2"
              onClick={() => createLink.mutate()}
              disabled={createLink.isPending}
            >
              {createLink.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              Generate Share Link
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
