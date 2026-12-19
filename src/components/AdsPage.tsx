import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Megaphone, ShieldAlert, Cookie, Tag, Mail } from "lucide-react";
import AdBlock from "./AdBlock";
import type { AdIntegration } from "../types";

interface AdsPageProps {
  theme?: "light" | "cyber";
}

type PublicAd = Pick<AdIntegration, "id" | "provider" | "name" | "config">;

const WARNING_POINTS = [
  {
    icon: Megaphone,
    text: "На странице показываются рекламные материалы сторонних рекламодателей и рекламных сетей (Яндекс Реклама, Adfox и другие). Содержимое блоков формируют они, а не студия CRYTEAM.",
  },
  {
    icon: Cookie,
    text: "При загрузке рекламных блоков внешние сервисы могут получать технические данные вашего браузера (IP-адрес, user-agent) и использовать cookie. Пока вы не подтвердите это окно, ничего из этого не загружается.",
  },
  {
    icon: Tag,
    text: "Каждый блок помечен «Реклама». У прямой рекламы указан рекламодатель и токен маркировки erid.",
  },
  {
    icon: ShieldAlert,
    text: "Прежде чем переходить по рекламным ссылкам и что-либо покупать, проверяйте рекламодателя самостоятельно.",
  },
];

export default function AdsPage({ theme = "cyber" }: AdsPageProps) {
  const dark = theme === "cyber";
  const navigate = useNavigate();
  // Состояние живёт, пока открыта вкладка: при каждом новом заходе предупреждение показывается снова
  const [accepted, setAccepted] = useState(false);
  const [ads, setAds] = useState<PublicAd[] | null>(null);
  const [contactEmail, setContactEmail] = useState("");

  useEffect(() => {
    if (!accepted) return;
    let cancelled = false;
    const load = async () => {
      try {
        const [adsRes, settingsRes] = await Promise.all([fetch("/api/ads"), fetch("/api/settings")]);
        if (cancelled) return;
        if (adsRes.ok) {
          const data = await adsRes.json();
          setAds(data.items || []);
        } else {
          setAds([]);
        }
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          setContactEmail(settings.studio_email || "");
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setAds([]);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [accepted]);

  // Escape и фокус: окно закрывается только осознанным выбором, Esc = «вернуться»
  useEffect(() => {
    if (accepted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [accepted, navigate]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10" id="ads-page">
      <div className="mb-8">
        <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${dark ? "text-white" : "text-[#1A1A1A]"}`}>Реклама</h1>
        <p className={`text-xs mt-1.5 leading-relaxed max-w-2xl ${dark ? "text-[#8a95a5]" : "text-neutral-500"}`}>
          Рекламные материалы партнёров студии. Они не относятся к услугам CRYTEAM и размещаются на отдельной странице.
        </p>
      </div>

      {accepted && (
        <>
          {ads === null ? (
            <p className={`text-xs ${dark ? "text-[#8a95a5]" : "text-neutral-500"}`}>Загрузка…</p>
          ) : ads.length === 0 ? (
            <div className={`text-center py-16 rounded-lg border ${dark ? "border-[#25262c] bg-[#17181c] text-[#8a95a5]" : "border-neutral-200 bg-white text-neutral-500"}`}>
              <p className="text-xs sm:text-sm">Сейчас рекламных материалов нет.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {ads.map(ad => <div key={ad.id}><AdBlock ad={ad} theme={theme} /></div>)}
            </div>
          )}

          {contactEmail && (
            <div className={`mt-10 flex items-center gap-3 text-xs ${dark ? "text-[#8a95a5]" : "text-neutral-500"}`}>
              <Mail size={14} />
              <span>
                Хотите разместить рекламу?{" "}
                <a href={`mailto:${contactEmail}`} className={`underline underline-offset-2 ${dark ? "hover:text-white" : "hover:text-neutral-900"}`}>
                  {contactEmail}
                </a>
              </span>
            </div>
          )}
        </>
      )}

      {!accepted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ads-warning-title"
          id="ads-warning-modal"
        >
          <div className={`w-full max-w-lg rounded-xl border p-6 sm:p-7 shadow-2xl ${
            dark ? "bg-[#17181c] border-[#25262c] text-slate-200" : "bg-white border-neutral-200 text-neutral-800"
          }`}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${dark ? "bg-[#1e1f25] text-amber-400" : "bg-amber-50 text-amber-600"}`}>
                <ShieldAlert size={18} />
              </div>
              <h2 id="ads-warning-title" className={`text-base font-bold ${dark ? "text-white" : "text-[#1A1A1A]"}`}>
                Рекламные интеграции
              </h2>
            </div>

            <p className={`text-xs mb-4 ${dark ? "text-[#8a95a5]" : "text-neutral-500"}`}>
              Вы переходите на страницу с рекламой. Что важно знать:
            </p>

            <ul className="space-y-3 mb-6">
              {WARNING_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-xs leading-relaxed">
                  <Icon size={15} className={`shrink-0 mt-0.5 ${dark ? "text-neutral-400" : "text-neutral-500"}`} />
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <button
                onClick={() => navigate("/")}
                id="ads-warning-back"
                className={`px-5 py-2.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  dark ? "border-[#25262c] text-neutral-300 hover:text-white hover:border-[#3a3c46]" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
                }`}
              >
                Вернуться на главную
              </button>
              <button
                onClick={() => setAccepted(true)}
                id="ads-warning-accept"
                autoFocus
                className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  dark ? "bg-white text-[#121316] hover:bg-neutral-200" : "bg-[#1A1A1A] text-white hover:bg-[#2A2A2A]"
                }`}
              >
                Понятно, продолжить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
