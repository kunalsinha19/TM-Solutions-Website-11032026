import { SOCIAL_LINKS, type SocialName } from "../../lib/site-config";

const ICONS: Record<SocialName, string> = {
  YouTube:
    "M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 00.5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 002.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 002.1-2.1C24 15.9 24 12 24 12s0-3.9-.5-5.8zM9.75 15.5v-7l6.5 3.5-6.5 3.5z",
  Instagram:
    "M7.5 1h9A6.5 6.5 0 0123 7.5v9a6.5 6.5 0 01-6.5 6.5h-9A6.5 6.5 0 011 16.5v-9A6.5 6.5 0 017.5 1zm0 2.2a4.3 4.3 0 00-4.3 4.3v9a4.3 4.3 0 004.3 4.3h9a4.3 4.3 0 004.3-4.3v-9a4.3 4.3 0 00-4.3-4.3h-9zM12 6.4a5.6 5.6 0 110 11.2 5.6 5.6 0 010-11.2zm0 2.2a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8zm5.9-3.8a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7z",
  Facebook:
    "M24 12a12 12 0 10-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.6-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0024 12z",
};

/** Round icon links. An account without an address in site-config is left out. */
export function SocialLinks({ className = "", linkClassName }: { className?: string; linkClassName: string }) {
  return (
    <ul className={`flex items-center ${className}`}>
      {SOCIAL_LINKS.map(({ name, url }) => (
        <li key={name}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Tara Maa Solutions on ${name}`}
            title={name}
            className={`flex items-center justify-center rounded-full transition-[transform,color,background-color,border-color] duration-150 ease-out active:scale-95 ${linkClassName}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d={ICONS[name]} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
