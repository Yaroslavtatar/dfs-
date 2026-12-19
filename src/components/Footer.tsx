import { Link } from "react-router-dom";
import { Mail, Send, Headset, CreditCard, ArrowUpRight, type LucideIcon } from "lucide-react";

interface FooterProps {
  theme?: "light" | "cyber";
}

const NAV_LINKS = [
  { to: "/", label: "Услуги и цены" },
  { to: "/portfolio", label: "Портфолио" },
  { to: "/ads", label: "Реклама" },
  { to: "/cabinet", label: "Личный кабинет" },
  { to: "/help", label: "Контакты и помощь" },
];

const CONTACTS: { icon: LucideIcon; label: string; sub: string; href: string; external?: boolean }[] = [
  { icon: Mail, label: "ceo@cryteam.ru", sub: "Почта", href: "mailto:ceo@cryteam.ru" },
  { icon: Send, label: "Telegram-канал", sub: "Новости студии", href: "https://t.me/cryteamru", external: true },
  { icon: Headset, label: "Написать менеджеру", sub: "Ответим в течение дня", href: "https://t.me/manager_cryteam", external: true },
];

export default function Footer({ theme = "light" }: FooterProps) {
  const dark = theme === "cyber";

  const text = dark ? "text-neutral-400" : "text-neutral-500";
  const heading = dark ? "text-neutral-100" : "text-neutral-900";
  const link = dark ? "hover:text-white" : "hover:text-neutral-900";
  const divider = dark ? "border-[#25262c]" : "border-neutral-200";
  const tile = dark ? "bg-[#1e1f25] text-neutral-300 border-[#25262c]" : "bg-neutral-100 text-neutral-600 border-neutral-200";
  const scrollTop = () => window.scrollTo({ top: 0 });

  return (
    <footer
      className={`border-t font-sans mt-auto ${dark ? "bg-[#17181c]" : "bg-white"} ${divider} ${text}`}
      id="main-footer"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* О студии */}
          <div className="lg:col-span-5">
            <p className={`font-extrabold text-xl tracking-tight ${heading}`}>CRYTEAM</p>
            <p className="text-sm leading-relaxed mt-3 max-w-md">
              Веб-студия: сайты, интернет-магазины и боты для Telegram. Берём проект от идеи до запуска и остаёмся на связи после сдачи.
            </p>
            <Link
              to="/"
              onClick={() => { scrollTop(); setTimeout(() => document.getElementById("catalog-section")?.scrollIntoView(), 50); }}
              className={`inline-flex items-center gap-1.5 mt-5 text-sm font-semibold transition ${heading} ${dark ? "hover:text-neutral-300" : "hover:text-neutral-600"}`}
            >
              Выбрать услугу <ArrowUpRight size={15} />
            </Link>
          </div>

          {/* Навигация */}
          <nav aria-label="Разделы сайта" className="lg:col-span-3">
            <h4 className={`text-xs uppercase tracking-wider font-semibold mb-4 ${heading}`}>Разделы</h4>
            <ul className="space-y-2.5 text-sm">
              {NAV_LINKS.map(item => (
                <li key={item.to}>
                  <Link to={item.to} onClick={scrollTop} className={`transition ${link}`}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Контакты */}
          <div className="lg:col-span-4">
            <h4 className={`text-xs uppercase tracking-wider font-semibold mb-4 ${heading}`}>Связаться с нами</h4>
            <ul className="space-y-3">
              {CONTACTS.map(({ icon: Icon, label, sub, href, external }) => (
                <li key={href}>
                  <a
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className={`group flex items-center gap-3 transition ${link}`}
                  >
                    <span className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition ${tile}`}>
                      <Icon size={16} strokeWidth={1.75} />
                    </span>
                    <span className="leading-tight">
                      <span className={`block text-sm ${heading}`}>{label}</span>
                      <span className="block text-xs mt-0.5">{sub}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={`mt-10 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${divider}`}>
          <span>© {new Date().getFullYear()} CRYTEAM. Все права защищены.</span>
          <span className="flex items-center gap-2" id="provider-yookassa-footer">
            <CreditCard size={15} strokeWidth={1.75} />
            Оплата онлайн через ЮKassa: банковские карты и СБП
          </span>
        </div>
      </div>
    </footer>
  );
}
