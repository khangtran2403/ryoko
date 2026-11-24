import { useState, type ReactNode } from "react";
import styles from "./ProgressiveImage.module.css";

interface ProgressiveImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  fallback?: ReactNode;
  fallbackLabel?: string;
  priority?: boolean;
  eager?: boolean;
}

export function ProgressiveImage({
  src,
  alt,
  width,
  height,
  className,
  fallback = "旅",
  fallbackLabel,
  priority = false,
  eager = false,
}: ProgressiveImageProps) {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  return (
    <div
      className={`${styles.frame}${className ? ` ${className}` : ""}`}
      data-image-state={state}
    >
      <img
        className={styles.image}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority || eager ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        onLoad={() => setState("loaded")}
        onError={() => setState("error")}
      />
      <div
        className={styles.fallback}
        role={state === "error" && fallbackLabel ? "img" : undefined}
        aria-label={state === "error" ? fallbackLabel : undefined}
        aria-hidden={state !== "error" || !fallbackLabel}
      >
        {fallback}
      </div>
    </div>
  );
}
