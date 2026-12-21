import { useState, type ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  quality?: number;
};

/**
 * Requests a resized WebP rendition only for public images in our catalog bucket.
 * If Supabase Image Transformations are unavailable, transparently falls back
 * to the untouched source URL.
 */
function transformedCatalogUrl(source: string, width: number, height: number, quality: number) {
  const base = (import.meta.env as { VITE_SUPABASE_URL?: string }).VITE_SUPABASE_URL;
  if (!base || !source || !Number.isFinite(width) || !Number.isFinite(height)) return source;
  try {
    const original = new URL(source);
    const project = new URL(base);
    const prefix = "/storage/v1/object/public/catalogo-joyas/";
    if (original.origin !== project.origin || !original.pathname.startsWith(prefix)) return source;
    original.pathname = original.pathname.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
    original.searchParams.set("width", String(Math.max(1, Math.round(width))));
    original.searchParams.set("height", String(Math.max(1, Math.round(height))));
    original.searchParams.set("resize", "cover");
    original.searchParams.set("quality", String(Math.min(90, Math.max(40, Math.round(quality)))));
    original.searchParams.set("format", "origin");
    return original.toString();
  } catch {
    return source;
  }
}

export function CatalogoStorageImage({ src, width, height, quality = 76, onError, ...props }: Props) {
  const [fallback, setFallback] = useState(false);
  const optimized = !fallback && typeof width === "number" && typeof height === "number"
    ? transformedCatalogUrl(src, width, height, quality)
    : src;
  return (
    <img
      {...props}
      src={optimized}
      width={width}
      height={height}
      onError={(event) => {
        if (!fallback && optimized !== src) {
          setFallback(true);
          return;
        }
        onError?.(event);
      }}
    />
  );
}
