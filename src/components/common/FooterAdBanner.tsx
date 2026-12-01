import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Megaphone, X } from 'lucide-react';

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT || '').trim();
const ADSENSE_SLOT = (import.meta.env.VITE_ADSENSE_SLOT || '').trim();
const CUSTOM_AD_IMAGE = (import.meta.env.VITE_AD_BANNER_IMAGE || '').trim();
const CUSTOM_AD_LINK = (import.meta.env.VITE_AD_BANNER_LINK || '').trim();
const CUSTOM_AD_TITLE = (import.meta.env.VITE_AD_BANNER_TITLE || '').trim();

const isSafeHttpUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const FooterAdBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);
  const adPushedRef = useRef(false);

  const hasAdSense = Boolean(ADSENSE_CLIENT && ADSENSE_SLOT);
  const hasCustomBanner = Boolean(
    CUSTOM_AD_IMAGE &&
      isSafeHttpUrl(CUSTOM_AD_IMAGE) &&
      (!CUSTOM_AD_LINK || isSafeHttpUrl(CUSTOM_AD_LINK))
  );

  useEffect(() => {
    if (!hasAdSense || dismissed || adPushedRef.current) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    try {
      const scriptId = 'vercel-adsense-script';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
          ADSENSE_CLIENT
        )}`;
        document.head.appendChild(script);
      }

      adPushedRef.current = true;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ad-blocker or script load failure must never affect app functionality
    }
  }, [hasAdSense, dismissed]);

  if (dismissed) {
    return <div className="h-16 lg:hidden print:hidden" aria-hidden="true" />;
  }

  return (
    <aside
      aria-label="Khu vực quảng cáo thương mại"
      className="w-full border-t border-slate-200/80 bg-[#F8FAFC] px-4 sm:px-6 lg:px-8 py-3 mb-16 lg:mb-0 print:hidden"
    >
      <div className="max-w-[970px] mx-auto">
        <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <Megaphone className="w-3 h-3 text-slate-400" />
            <span>Quảng cáo</span>
          </span>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            title="Ẩn khung quảng cáo trong phiên này"
            aria-label="Ẩn khung quảng cáo"
          >
            <span>Ẩn</span>
            <X className="w-3 h-3" />
          </button>
        </div>

        <div className="w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          {hasAdSense ? (
            <div className="w-full min-h-[60px] sm:min-h-[90px] flex items-center justify-center overflow-hidden">
              <ins
                className="adsbygoogle block w-full text-center"
                data-ad-client={ADSENSE_CLIENT}
                data-ad-slot={ADSENSE_SLOT}
                data-ad-format="horizontal"
                data-full-width-responsive="true"
              />
            </div>
          ) : hasCustomBanner ? (
            CUSTOM_AD_LINK ? (
              <a
                href={CUSTOM_AD_LINK}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="block w-full group"
              >
                <img
                  src={CUSTOM_AD_IMAGE}
                  alt={CUSTOM_AD_TITLE || 'Quảng cáo thương mại'}
                  loading="lazy"
                  className="w-full max-h-[90px] object-contain mx-auto transition-opacity group-hover:opacity-95"
                />
              </a>
            ) : (
              <img
                src={CUSTOM_AD_IMAGE}
                alt={CUSTOM_AD_TITLE || 'Quảng cáo thương mại'}
                loading="lazy"
                className="w-full max-h-[90px] object-contain mx-auto"
              />
            )
          ) : (
            <div className="w-full min-h-[60px] sm:min-h-[76px] px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 bg-linear-to-r from-slate-50 via-white to-blue-50/40">
              <div className="flex items-center gap-2.5 min-w-0 text-center sm:text-left">
                <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#0B5ED7] shrink-0">
                  <Megaphone className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    Khu vực hiển thị quảng cáo thương mại (Responsive Banner)
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Tự động co giãn theo màn hình · Sẵn sàng gắn Google AdSense hoặc Banner đối tác trên Vercel
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
                <ExternalLink className="w-3 h-3" />
                <span className="sm:hidden">320×50</span>
                <span className="hidden sm:inline">728×90 / Responsive</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
