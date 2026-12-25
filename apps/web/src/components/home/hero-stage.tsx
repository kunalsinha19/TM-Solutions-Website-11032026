"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

export type StageCategory = { name: string; photo: string | null };

const href = (name: string) => `/products?category=${encodeURIComponent(name)}`;

/**
 * Homepage hero. The category index drives the stage: pointing at (or tabbing to)
 * a category brings its machine on; clicking opens that category.
 */
export function HeroStage({ categories, children }: { categories: StageCategory[]; children: ReactNode }) {
  const [active, setActive] = useState(0);
  // Only the first photo loads with the page; the rest wait for a device that can hover.
  const [loadAll, setLoadAll] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (min-width: 1024px)").matches) return;
    const t = setTimeout(() => setLoadAll(true), 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="overflow-hidden rounded-[2rem] bg-stage text-on-stage">
      <div className="grid lg:min-h-[30rem] lg:grid-cols-[1.08fr_0.92fr]">
        <div className="flex flex-col justify-center px-6 pt-10 sm:px-10 sm:pt-14 lg:py-14 lg:pl-14 lg:pr-4">
          {children}
        </div>

        <div className="relative h-72 sm:h-96 lg:h-auto">
          {categories.map((cat, i) =>
            cat.photo && (i === 0 || loadAll) ? (
              <Image
                key={cat.name}
                src={cat.photo}
                alt={i === active ? cat.name : ""}
                aria-hidden={i !== active}
                fill
                priority={i === 0}
                loading={i === 0 ? undefined : "eager"}
                sizes="(max-width: 1024px) 100vw, 620px"
                className="stage-photo stage-swap p-6 sm:p-8 lg:p-10"
                data-active={i === active}
              />
            ) : null
          )}
        </div>
      </div>

      <nav aria-label="Product categories" className="border-t border-on-stage/15 px-2 sm:px-6">
        <ul className="flex snap-x gap-1 overflow-x-auto py-3 [scrollbar-width:none] lg:flex-wrap lg:justify-center lg:gap-0 [&::-webkit-scrollbar]:hidden">
          {categories.map((cat, i) => (
            <li key={cat.name} className="shrink-0 snap-start">
              <Link
                href={href(cat.name)}
                onPointerEnter={(e) => { if (e.pointerType === "mouse" && loadAll) setActive(i); }}
                onFocus={() => { if (loadAll) setActive(i); }}
                className={`flex min-h-11 items-center rounded-full px-4 text-sm font-semibold lg:px-2.5 lg:text-[0.8125rem] transition-colors duration-150 ${
                  i === active ? "lg:bg-on-stage lg:text-stage" : "hover:bg-on-stage/10"
                }`}
              >
                {cat.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
