import { useState, useRef } from "react";
import { ImagePlus, X, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ValuationImageUploadProps {
  imageUrl: string | null;
  onImageChange: (url: string | null) => void;
  bucket: "valuation-images" | "comparable-images";
  recordId?: string;
  /** compact: small icon button only, no inline preview */
  compact?: boolean;
  /** showPreview: render an image preview below the upload control */
  showPreview?: boolean;
}

// Max 200KB optimised size
const MAX_SIZE_KB = 200;

function resizeImage(file: File, maxKB: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      const maxDim = 800;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      let quality = 0.8;
      const tryCompress = () => {
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Compression failed"));
            if (blob.size > maxKB * 1024 && quality > 0.3) {
              quality -= 0.1;
              tryCompress();
            } else {
              resolve(blob);
            }
          },
          "image/webp",
          quality
        );
      };
      tryCompress();
    };
    img.onerror = reject;
    img.src = url;
  });
}

export function ValuationImageUpload({ imageUrl, onImageChange, bucket, recordId, compact = false, showPreview = false }: ValuationImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    setIsUploading(true);
    try {
      const optimised = await resizeImage(file, MAX_SIZE_KB);
      const path = `${recordId || crypto.randomUUID()}-${Date.now()}.webp`;

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(path, optimised, { contentType: "image/webp", upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path);
      onImageChange(urlData.publicUrl);
      toast.success(`Image uploaded (${(optimised.size / 1024).toFixed(0)} KB)`);
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Failed to upload image");
    } finally {
      setIsUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    if (!imageUrl) return;
    try {
      const pathMatch = imageUrl.match(new RegExp(`${bucket}/(.+)$`));
      if (pathMatch) {
        await supabase.storage.from(bucket).remove([pathMatch[1]]);
      }
      onImageChange(null);
      toast.success("Image removed");
    } catch {
      toast.error("Failed to remove image");
    }
  };

  // Compact mode: small icon button + optional separate preview
  if (compact) {
    return (
      <div className="space-y-3">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-sm text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {isUploading ? "Uploading..." : imageUrl ? "Replace photo" : "Upload photo"}
          </button>
          {imageUrl && (
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs text-destructive hover:bg-destructive/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Remove
            </button>
          )}
        </div>

        {/* Separate image preview when showPreview is true */}
        {showPreview && imageUrl && (
          <div className="relative group rounded-lg overflow-hidden border border-border w-fit">
            <img src={imageUrl} alt="Listing" className="h-36 w-auto max-w-full object-cover rounded-lg" />
            <button
              type="button"
              onClick={handleRemove}
              className="absolute top-1.5 right-1.5 p-1 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Default (full) mode — kept for backward compat
  return (
    <div className="space-y-2">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
      {imageUrl ? (
        <div className="relative group rounded-lg overflow-hidden border border-border">
          <img src={imageUrl} alt="Listing" className="w-full h-40 object-cover" />
          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-2 right-2 p-1 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={isUploading}
          className="w-full h-28 rounded-lg border-2 border-dashed border-border hover:border-primary/50 flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs">Optimising & uploading...</span>
            </>
          ) : (
            <>
              <ImagePlus className="w-6 h-6" />
              <span className="text-xs">Upload listing photo</span>
              <span className="text-[10px] text-muted-foreground">Auto-resized to &lt;200KB webp</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
