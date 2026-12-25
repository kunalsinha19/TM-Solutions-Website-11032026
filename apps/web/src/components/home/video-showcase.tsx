"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { SocialLinks } from "../layout/social-links";

export type ShowcaseVideo = { id: string; title: string; thumbnail: string };

/** YouTube's tall 1080x1920 picture. The API's one is wide and turns soft when cropped, but always exists. */
function VideoPicture({ video }: { video: ShowcaseVideo }) {
  const [tallMissing, setTallMissing] = useState(false);
  return (
    <Image
      src={tallMissing ? video.thumbnail : `https://i.ytimg.com/vi/${video.id}/oardefault.jpg`}
      onError={() => setTallMissing(true)}
      alt=""
      fill
      sizes="(max-width: 640px) 62vw, (max-width: 1024px) 30vw, 240px"
      className="object-cover transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-105"
    />
  );
}

/** Real machine videos from the TMS YouTube channel. The player loads only when one is pressed. */
export function VideoShowcase({ videos }: { videos: ShowcaseVideo[] }) {
  const [playing, setPlaying] = useState<string | null>(null);

  return (
    <section className="bg-[#0f1f3d] py-16 text-white sm:py-20" aria-labelledby="videos-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="videos-heading" className="text-3xl font-bold lg:text-[2.625rem] lg:leading-[1.1]">
              See the machines running
            </h2>
            <p className="mt-3 max-w-[48ch] text-slate-300">
              Short videos of cutting, binding, creasing and laminating. Press one to play it here.
            </p>
          </div>
          <Link
            href="/youtube"
            className="inline-flex min-h-12 shrink-0 items-center self-start rounded-full bg-[#f5c451] px-6 text-[0.9375rem] font-bold text-[#0f1f3d] transition-[transform,background-color] duration-150 ease-out hover:bg-[#ffd676] active:scale-[0.97] sm:self-auto"
          >
            Watch all videos
          </Link>
        </div>

        <ul className="-mx-4 mt-9 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
          {videos.map((video) => (
            <li key={video.id} className="w-[62%] shrink-0 snap-start sm:w-[30%] lg:w-auto">
              <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-black">
                {playing === video.id ? (
                  <iframe
                    className="absolute inset-0 h-full w-full"
                    src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    title={video.title}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying(video.id)}
                    aria-label={`Play: ${video.title}`}
                    className="group absolute inset-0 h-full w-full focus-visible:outline-offset-[-4px] focus-visible:outline-[#f5c451]"
                  >
                    <VideoPicture video={video} />
                    <span className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0f1f3d] transition-[transform,background-color] duration-150 ease-out group-active:scale-95 [@media(hover:hover)]:group-hover:bg-[#f5c451]">
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
                        <path d="M5 2.6v12.8a.8.8 0 001.2.7l10-6.4a.8.8 0 000-1.4l-10-6.4A.8.8 0 005 2.6z" />
                      </svg>
                    </span>
                  </button>
                )}
              </div>
              <p className="mt-3 line-clamp-2 text-sm font-semibold leading-snug">{video.title}</p>
            </li>
          ))}
        </ul>

        <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-3">
          <p className="font-semibold">Follow Tara Maa Solutions</p>
          <SocialLinks
            className="gap-2"
            linkClassName="h-11 w-11 border border-white/25 text-white hover:border-[#f5c451] hover:text-[#f5c451]"
          />
        </div>
      </div>
    </section>
  );
}
