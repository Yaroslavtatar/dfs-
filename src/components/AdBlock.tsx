import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import type { AdIntegration } from "../types";

declare global {
  interface Window {
    yaContextCb?: Array<() => void>;
    Ya?: any;
  }
}

// Скрипт Яндекса (общий для Adfox и Яндекс Рекламы) подгружаем один раз и только когда
// посетитель уже подтвердил предупреждение на странице «Реклама».
let yandexContextPromise: Promise<void> | null = null;

function loadYandexContext(): Promise<void> {
  window.yaContextCb = window.yaContextCb || [];
  if (!yandexContextPromise) {
    yandexContextPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://yandex.ru/ads/system/context.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        yandexContextPromise = null;
        reject(new Error("Yandex ads script was blocked"));
      };
      document.head.appendChild(script);
    });
  }
  return yandexContextPromise;
}

interface AdBlockProps {
  ad: Pick<AdIntegration, "id" | "provider" | "name" | "config">;
  theme?: "light" | "cyber";
}

/** Пометка «Реклама» обязательна для любого рекламного блока, независимо от провайдера. */
function AdLabel({ dark, children }: { dark: boolean; children?: ReactNode }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-2 text-[10px] font-mono uppercase tracking-wider border-b ${
      dark ? "border-[#25262c] text-[#8a95a5]" : "border-neutral-200 text-neutral-500"
    }`}>
      <span>Реклама</span>
      {children}
    </div>
  );
}

function YandexAd({ ad, dark }: { ad: AdBlockProps["ad"]; dark: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const containerId = ad.provider === "adfox" ? `adfox_${ad.id}` : `yandex_rtb_${ad.id}`;
  const height = ad.config.height || 250;

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;

    loadYandexContext()
      .then(() => {
        if (cancelled) return;
        window.yaContextCb!.push(() => {
          if (cancelled || !window.Ya) return;
          try {
            if (ad.provider === "adfox") {
              const params: Record<string, string> = {};
              if (ad.config.p1) params.p1 = ad.config.p1;
              if (ad.config.p2) params.p2 = ad.config.p2;
              window.Ya.adfoxCode.create({
                ownerId: Number(ad.config.owner_id),
                containerId,
                params,
              });
            } else {
              window.Ya.Context.AdvManager.render({
                blockId: ad.config.block_id,
                renderTo: containerId,
              });
            }
          } catch (e) {
            console.error("Ad render failed", e);
            setFailed(true);
          }
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (container) container.innerHTML = "";
    };
  }, [ad.id, ad.provider, ad.config.owner_id, ad.config.p1, ad.config.p2, ad.config.block_id, containerId]);

  return (
    <>
      <div ref={containerRef} id={containerId} style={{ minHeight: failed ? undefined : height }} />
      {failed && (
        <p className={`px-4 py-6 text-xs text-center ${dark ? "text-[#8a95a5]" : "text-neutral-500"}`}>
          Рекламный блок не загрузился — возможно, его блокирует расширение браузера.
        </p>
      )}
    </>
  );
}

function CustomCodeAd({ ad }: { ad: AdBlockProps["ad"] }) {
  // Произвольный код исполняется в изолированном iframe без доступа к сайту, cookie и токену администратора
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:0;background:transparent;font-family:sans-serif}</style></head><body>${ad.config.html || ""}</body></html>`;
  return (
    <iframe
      title={ad.name}
      srcDoc={doc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      loading="lazy"
      style={{ width: "100%", height: ad.config.height || 250, border: 0, display: "block" }}
    />
  );
}

function DirectAd({ ad, dark }: { ad: AdBlockProps["ad"]; dark: boolean }) {
  const c = ad.config;
  return (
    <a
      href={c.link}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={`flex flex-col sm:flex-row gap-4 p-4 transition ${dark ? "hover:bg-[#1e1f25]" : "hover:bg-neutral-50"}`}
    >
      {c.image_url && (
        <img
          src={c.image_url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full sm:w-48 h-32 sm:h-auto object-cover rounded-md shrink-0"
        />
      )}
      <div className="flex flex-col justify-between gap-3 min-w-0">
        <div>
          <h3 className={`text-sm font-bold ${dark ? "text-white" : "text-[#1A1A1A]"}`}>{c.title}</h3>
          {c.text && <p className={`text-xs leading-relaxed mt-1.5 ${dark ? "text-[#8a95a5]" : "text-neutral-600"}`}>{c.text}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${dark ? "text-white" : "text-[#1A1A1A]"}`}>
            {c.button_text || "Подробнее"} <ExternalLink size={12} />
          </span>
        </div>
      </div>
    </a>
  );
}

export default function AdBlock({ ad, theme = "cyber" }: AdBlockProps) {
  const dark = theme === "cyber";
  const isDirect = ad.provider === "direct";

  return (
    <article
      className={`border rounded-lg overflow-hidden ${dark ? "bg-[#17181c] border-[#25262c]" : "bg-white border-neutral-200"}`}
      aria-label={`Реклама: ${ad.name}`}
    >
      <AdLabel dark={dark}>
        {isDirect && (
          <span className="normal-case tracking-normal text-right">
            {ad.config.advertiser}
            {ad.config.erid ? ` · erid: ${ad.config.erid}` : ""}
          </span>
        )}
      </AdLabel>
      {isDirect && <DirectAd ad={ad} dark={dark} />}
      {(ad.provider === "adfox" || ad.provider === "yandex_rsya") && <YandexAd ad={ad} dark={dark} />}
      {ad.provider === "custom_code" && <CustomCodeAd ad={ad} />}
    </article>
  );
}
