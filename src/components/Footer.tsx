import { Link } from "react-router-dom";
import { Mail, MessageSquare, Send } from "lucide-react";
import Icon8 from "./Icon8";

interface FooterProps {
  theme?: "light" | "cyber";
}

const NAV_LINKS = [
  { to: "/", label: "Услуги и цены" },
  { to: "/portfolio", label: "Портфолио" },
  { to: "/cabinet", label: "Личный кабинет" },
  { to: "/help", label: "Контакты и помощь" },
];

export default function Footer({ theme = "light" }: FooterProps) {
  const dark = theme === "cyber";

  const text = dark ? "text-neutral-400" : "text-neutral-500";
  const heading = dark ? "text-neutral-100" : "text-neutral-900";
  const link = dark ? "hover:text-white" : "hover:text-neutral-900";
  const scrollTop = () => window.scrollTo({ top: 0 });

  return (
    <footer
      className={`border-t font-sans mt-auto ${dark ? "bg-[#17181c] border-[#25262c]" : "bg-white border-neutral-200"} ${text}`}
      id="main-footer"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* О студии */}
          <div className="lg:col-span-2">
            <p className={`font-extrabold text-xl tracking-tight ${heading}`}>CRYTEAM</p>
            <p className="text-sm leading-relaxed mt-3 max-w-md">
              Веб-студия: сайты, интернет-магазины и боты для Telegram. Берём проект от идеи до запуска и остаёмся на связи после сдачи.
            </p>
          </div>

          {/* Навигация */}
          <nav aria-label="Разделы сайта">
            <h4 className={`text-sm font-semibold mb-3 ${heading}`}>Разделы</h4>
            <ul className="space-y-2 text-sm">
              {NAV_LINKS.map(item => (
                <li key={item.to}>
                  <Link to={item.to} onClick={scrollTop} className={`transition ${link}`}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Контакты */}
          <div>
            <h4 className={`text-sm font-semibold mb-3 ${heading}`}>Связаться с нами</h4>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5">
                <Icon8 name="mail" size={20} fallback={Mail} />
                <a href="mailto:ceo@cryteam.ru" className={`transition ${link}`}>ceo@cryteam.ru</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Icon8 name="telegram-app" size={20} fallback={Send} />
                <a href="https://t.me/cryteamru" target="_blank" rel="noopener noreferrer" className={`transition ${link}`}>Telegram-канал</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Icon8 name="online-support" size={20} fallback={MessageSquare} />
                <a href="https://t.me/manager_cryteam" target="_blank" rel="noopener noreferrer" className={`transition ${link}`}>Написать менеджеру</a>
              </li>
            </ul>
          </div>
        </div>

        <div className={`mt-8 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${dark ? "border-[#25262c]" : "border-neutral-200"}`}>
          <span>© {new Date().getFullYear()} CRYTEAM. Все права защищены.</span>
          <span className="flex items-center gap-2" id="provider-yookassa-footer">
            <Icon8 name="bank-card-back-side" size={18} />
            Оплата онлайн через ЮKassa: банковские карты и СБП
          </span>
        </div>
      </div>
    </footer>
  );
}
