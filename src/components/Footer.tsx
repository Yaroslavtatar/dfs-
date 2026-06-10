import { Mail, Send, MessageSquare } from "lucide-react";

interface FooterProps {
  theme?: "light" | "cyber";
}

export default function Footer({ theme = "light" }: FooterProps) {
  const isCyber = theme === "cyber";

  return (
    <footer className={`border-t font-sans py-12 mt-auto transition-colors duration-500 ${
      isCyber 
        ? "bg-[#040816]/90 border-[#152758] text-slate-400" 
        : "bg-white border-neutral-200 text-neutral-500"
    }`} id="main-footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand Info */}
          <div className="md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <span className={`font-sans font-extrabold text-xl tracking-tight ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>
                CRYTEAM
              </span>
              <span className={`text-[10px] px-2.5 py-0.5 rounded font-mono uppercase ${
                isCyber ? "bg-[#12204B] text-sky-400 border border-sky-500/20" : "bg-[#E30613]/10 text-[#E30613] font-bold"
              }`}>
                Веб-студия
              </span>
            </div>
            <p className="text-sm max-w-sm leading-relaxed">
              Разрабатываем эстетичные, быстрые и технологичные цифровые решения: от различных современных сайтов до многофункциональных ботов для абсолютно любых бизнес-задач (в особенности для Telegram).
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className={`font-sans font-bold mb-4 text-xs uppercase tracking-wider ${isCyber ? "text-sky-305" : "text-[#1A1A1A]"}`}>
              Навигация
            </h4>
            <ul className="space-y-3 text-xs">
              <li>
                <a href="#catalog-section" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>Услуги и цены</a>
              </li>
              <li>
                <a href="#calculator-section" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>Интерактивный калькулятор</a>
              </li>
              <li>
                <a href="#tech-stack-component" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>Технологический стек</a>
              </li>
            </ul>
          </div>

          {/* Contacts */}
          <div>
            <h4 className={`font-sans font-bold mb-4 text-xs uppercase tracking-wider ${isCyber ? "text-sky-305" : "text-[#1A1A1A]"}`}>
              Контакты Студии
            </h4>
            <ul className="space-y-3 text-xs">
              <li className="flex items-center gap-2">
                <Mail size={13} className={isCyber ? "text-sky-450" : "text-neutral-400"} />
                <a href="mailto:ceo@cryteam.ru" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>ceo@cryteam.ru</a>
              </li>
              <li className="flex items-center gap-2">
                <Send size={13} className={isCyber ? "text-sky-450" : "text-neutral-400"} />
                <a href="https://t.me/cryteamru" target="_blank" rel="noopener noreferrer" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>Telegram Канал</a>
              </li>
              <li className="flex items-center gap-2">
                <MessageSquare size={13} className={isCyber ? "text-sky-450" : "text-neutral-400"} />
                <a href="https://t.me/manager_cryteam" target="_blank" rel="noopener noreferrer" className={`transition duration-200 ${isCyber ? "hover:text-sky-400" : "hover:text-[#1A1A1A]"}`}>Менеджер поддержки</a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className={`border-t pt-8 flex flex-col sm:flex-row justify-between items-center gap-6 text-xs ${
          isCyber ? "border-[#152758]/50 text-slate-400" : "border-neutral-200 text-neutral-500"
        }`}>
          <div className="flex flex-col gap-1">
            <span>© {new Date().getFullYear()} Студия CRYTEAM. Все права защищены.</span>
            <span className="text-[10px] opacity-75">Проектирование и создание масштабируемых сертифицированных ИТ-продуктов.</span>
          </div>

          {/* YooKassa Payment Provider Badge */}
          <div className={`flex items-center gap-3 px-4 py-2 rounded-xl border transition ${
            isCyber ? "bg-[#0A122E]/80 border-[#1C2C5E] text-slate-300" : "bg-neutral-50 border-neutral-200 text-neutral-700"
          }`} id="provider-yookassa-footer">
            <span className="text-[10px] uppercase font-mono tracking-wider opacity-75">Прием платежей:</span>
            <div className="flex items-center gap-1.5 font-sans font-extrabold select-none">
              <div className="w-5 h-5 rounded-full bg-black text-white flex items-center justify-center text-[10px] font-serif italic">ю</div>
              <span className="tracking-tight text-xs font-black">Ю<span className="font-normal text-neutral-400">Kassa</span></span>
            </div>
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Шлюз активен" />
          </div>

          <div className="text-center sm:text-right text-[11px] font-medium">
            Лицензированный шлюз ЮKassa Online Merchant
          </div>
        </div>
      </div>
    </footer>
  );
}
