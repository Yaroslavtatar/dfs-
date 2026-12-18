import React, { useState } from "react";
import type { LucideIcon } from "lucide-react";

interface Icon8Props {
  /** Имя иконки на icons8, например "invoice" → https://img.icons8.com/fluency/48/invoice.png */
  name: string;
  size?: number;
  /** Стиль набора icons8. fluency — цветной, одинаково читается на светлом и тёмном фоне. */
  style?: "fluency" | "color" | "ios-filled" | "ios";
  /** Запасная иконка lucide: показывается, если картинка не загрузилась (нет сети, нет такого имени). */
  fallback?: LucideIcon;
  className?: string;
  alt?: string;
}

/**
 * Иконка с icons8.ru. Отдаётся с CDN img.icons8.com, ссылка вида
 * https://img.icons8.com/{style}/{size}/{name}.png. Для 2x-экранов подключаем версию в двойном размере.
 */
export default function Icon8({
  name,
  size = 24,
  style = "fluency",
  fallback: Fallback,
  className = "",
  alt = "",
}: Icon8Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return Fallback ? <Fallback size={Math.round(size * 0.8)} className={className} aria-hidden="true" /> : null;
  }

  const base = `https://img.icons8.com/${style}`;
  const src = `${base}/${size}/${name}.png`;
  const src2x = `${base}/${size * 2}/${name}.png`;

  return (
    <img
      src={src}
      srcSet={`${src} 1x, ${src2x} 2x`}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 select-none ${className}`}
    />
  );
}
