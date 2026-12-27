import { useState, type ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  quality?: number;
  responsive?: boolean;
  fit?: "cover" | "contain";
};

/**
 * Requests resized WebP renditions only for public images in our catalog bucket.
 * Responsive images receive a width-based srcSet so the browser can select a
 * rendition suited to the rendered slot and device pixel ratio.
 * If Supabase Image Transformations are unavailable, falls back to the source.
 */
function transformedCatalogUrl(source: string, width: number, height: number, quality: number, fit: "cover" | "contain") {
  const base = (import.meta.env as { VITE_SUPABASE_URL?: string }).VITE_SUPABASE_URL;
  if (!base || !source || !Number.isFinite(width) || !Number.isFinite(height)) return source;
  try {
    const original = new URL(source);
    const project = new URL(base);
    const allowedPrefixes = [
      "/storage/v1/object/public/catalogo-joyas/",
      "/storage/v1/object/public/identidades-comerciales/",
    ];
    if (original.origin !== project.origin || !allowedPrefixes.some((prefix) => original.pathname.startsWith(prefix))) return source;
    original.pathname = original.pathname.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
    original.searchParams.set("width", String(Math.max(1, Math.round(width))));
    original.searchParams.set("height", String(Math.max(1, Math.round(height))));
    original.searchParams.set("resize", fit);
    original.searchParams.set("quality", String(Math.min(90, Math.max(40, Math.round(quality)))));
    // Keep alpha-capable formats while allowing Supabase to resize them.
    // format=origin preserves PNG/WebP transparency; opaque formats use WebP.
    const sourcePath = original.pathname.toLowerCase();
    original.searchParams.set("format", /\.(png|webp)$/.test(sourcePath) ? "origin" : "webp");
    return original.toString();
  } catch {
    return source;
  }
}

export function CatalogoStorageImage({ src, width, height, quality = 76, responsive = true, fit = "cover", loading = "lazy", decoding = "async", fetchPriority = "low", onError, ...props }: Props) {
  const [fallback, setFallback] = useState(false);
  const hasDimensions = typeof width === "number" && typeof height === "number";
  const optimized = !fallback && hasDimensions
    ? transformedCatalogUrl(src, width, height, quality, fit)
    : src;
  const srcSet = !fallback && responsive && hasDimensions
    ? [64, 96, 128, 192, 256, 320, 480, 640, 960, 1280, 1600, 1920]
        .filter((candidate) => candidate < width || candidate === width)
        .map((candidate) => {
          const candidateHeight = Math.max(1, Math.round(candidate * height / width));
          const url = transformedCatalogUrl(src, candidate, candidateHeight, quality, fit);
          return url === src ? null : `${url} ${candidate}w`;
        })
        .filter((candidate): candidate is string => candidate !== null)
        .join(", ") || undefined
    : undefined;

  return (
    <img
      {...props}
      src={optimized}
      {...(srcSet ? { srcSet } : {})}
      sizes={props.sizes}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      data-aurum-image-optimized={!fallback && optimized !== src ? "true" : "false"}
      data-aurum-image-format={!fallback && optimized !== src ? "webp" : "original"}
      data-aurum-target-width={hasDimensions ? width : undefined}
      data-aurum-target-height={hasDimensions ? height : undefined}
      data-aurum-responsive={responsive ? "true" : "false"}
      data-aurum-image-sizes={props.sizes}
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
