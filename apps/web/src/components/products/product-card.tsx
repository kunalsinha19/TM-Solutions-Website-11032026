"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type PointerEvent } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import type { Product } from "@tara-maa/shared-types";
import { getProductImage } from "../../lib/category-media";

const SPRING = { stiffness: 180, damping: 22, mass: 0.6 };
const DRIFT = 10; // px the photo follows the cursor

export function ProductCard({
  product,
  priority = false,
  size = "default",
}: {
  product: Product & { price?: number };
  priority?: boolean;
  /** "feature" fills a two-by-two grid cell */
  size?: "default" | "feature";
}) {
  const image = getProductImage(product);
  const category = product.tags?.[0] ?? "";
  const [imgFailed, setImgFailed] = useState(false);
  const feature = size === "feature";

  const reduceMotion = useReducedMotion();
  const x = useSpring(useMotionValue(0), SPRING);
  const y = useSpring(useMotionValue(0), SPRING);

  function follow(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse" || reduceMotion) return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - r.left) / r.width - 0.5) * DRIFT * 2);
    y.set(((e.clientY - r.top) / r.height - 0.5) * DRIFT * 2);
  }
  function settle() {
    x.set(0);
    y.set(0);
  }

  return (
    <Link
      href={`/products/${product.slug}`}
      onPointerMove={follow}
      onPointerLeave={settle}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-panel transition-[transform,box-shadow,border-color] duration-200 ease-out active:scale-[0.985] [@media(hover:hover)]:hover:border-accent/40 [@media(hover:hover)]:hover:shadow-card-hover"
    >
      {/* Photos are square shots on white, so the well is white in every theme and never crops the machine */}
      <div
        className={`relative overflow-hidden bg-white ${
          feature ? "aspect-[4/3] lg:aspect-auto lg:min-h-0 lg:flex-1" : "aspect-[4/3]"
        }`}
      >
        {image && !imgFailed ? (
          <motion.div style={{ x, y }} className={`absolute ${feature ? "inset-6 sm:inset-8" : "inset-4"}`}>
            <Image
              src={image.url}
              alt={image.alt}
              fill
              className="object-contain transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]"
              sizes={
                feature
                  ? "(max-width: 1024px) 100vw, 800px"
                  : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
              }
              priority={priority}
              onError={() => setImgFailed(true)}
            />
          </motion.div>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
            Photo on request
          </div>
        )}
        {product.isFeatured && (
          <span className="absolute left-4 top-4 rounded-full bg-[var(--color-action)] px-3 py-1 text-xs font-semibold text-[var(--color-on-action)]">
            Featured
          </span>
        )}
      </div>

      <div className={`flex flex-col border-t border-border/70 ${feature ? "p-6 sm:p-7" : "flex-1 p-5"}`}>
        {category && <p className="text-[0.8125rem] font-medium text-accent">{category}</p>}
        <h3 className={`mt-1 break-words font-bold leading-snug ${feature ? "text-xl sm:text-2xl" : "text-[1.0625rem]"}`}>
          {product.name}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
          {product.shortDescription || product.metaDescription}
        </p>
        <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold text-accent">
          View details
          <svg
            width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"
            className="transition-transform duration-200 ease-out [@media(hover:hover)]:group-hover:translate-x-1"
          >
            <path d="M1 7h12M7 1l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </span>
      </div>
    </Link>
  );
}
