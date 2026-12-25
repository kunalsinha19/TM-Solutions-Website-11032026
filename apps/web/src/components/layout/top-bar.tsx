import { SocialLinks } from "./social-links";
import { SITE_CONFIG } from "../../lib/site-config";

/** Navy strip above the header: contact details and social accounts. Scrolls away with the page. */
export function TopBar({ email, phone }: { email?: string | null; phone?: string | null }) {
  const displayEmail = email || SITE_CONFIG.contactEmail;
  const displayPhone = phone || SITE_CONFIG.contactPhone;
  const link = "flex min-h-10 items-center transition-colors hover:text-[#f5c451]";

  return (
    <div className="relative z-10 border-b-2 border-[#d4a02a] bg-[#0f1f3d] text-[0.8125rem] font-medium text-slate-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <a href={`tel:${displayPhone.replace(/[\s-]/g, "")}`} className={`${link} whitespace-nowrap tabular-nums`}>
            {displayPhone}
          </a>
          <a href={`mailto:${displayEmail}`} className={`${link} max-sm:hidden`}>
            {displayEmail}
          </a>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-300 max-md:hidden">Watch our machines at work</span>
          <SocialLinks linkClassName="h-10 w-10 text-white hover:bg-white/10 hover:text-[#f5c451]" />
        </div>
      </div>
    </div>
  );
}
