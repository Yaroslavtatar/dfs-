import { useState, useEffect } from "react";
import { Code2, Database, Shield, BarChart3, Laptop, Cpu, Terminal, Search, Settings } from "lucide-react";

interface TechStackProps {
  theme?: "light" | "cyber";
}

export default function TechStack({ theme = "cyber" }: TechStackProps) {
  const [activeCategory, setActiveCategory] = useState<"all" | "frontend" | "backend" | "db" | "sec">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [config, setConfig] = useState({
    title: "Инфраструктура веб-студии",
    desc: "Мы собираем проекты на основе современного, открытого и быстрого системного ПО, сводя к нулю риски безопасности и увеличивая производительность сервисов."
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          setConfig(prev => ({
            title: data.studio_infrastructure_title || prev.title,
            desc: data.studio_infrastructure_desc || prev.desc
          }));
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchSettings();
  }, []);

  const isCyber = theme === "cyber";

  const techItems = [
    { name: "React + Vite SPA", category: "frontend", icon: Code2, version: "v18.x / v19.x", desc: "Ультрабыстрые интерфейсы со сложной компонентной логикой" },
    { name: "Node.js & Express", category: "backend", icon: Cpu, version: "v20.x", desc: "Отказоустойчивое ядро, асинхронные обработчики" },
    { name: "SQLite Safe Storage", category: "db", icon: Database, version: "v3.x", desc: "Локальное транзакционное решение, устойчивое к сбоям" },
    { name: "TypeScript Core", category: "all", icon: Terminal, version: "v5.x", desc: "Строгая типизация для исключения рантайм-сбоев" },
    { name: "Tailwind CSS", category: "frontend", icon: Laptop, version: "v4.0", desc: "Адаптивные и отзывчивые интерфейсы с чистой версткой" },
    { name: "Drizzle ORM", category: "db", icon: Settings, version: "v0.30", desc: "Типизированные безопасные SQL-запросы к БД" },
    { name: "Security Sandboxing", category: "sec", icon: Shield, version: "Core Protection", desc: "Надежное экранирование ввода и валидация данных" },
    { name: "XSS Protection Module", category: "sec", icon: Shield, version: "Header Security", desc: "Контроль заголовков контента (CSPs) и авторизация по соли" },
    { name: "D3 & Recharts Engines", category: "frontend", icon: BarChart3, version: "v2.x", desc: "Интерактивные диаграммы и динамическая отрисовка финансовых логов" },
    { name: "JSON Web Tokens (JWT)", category: "sec", icon: Shield, version: "Session", desc: "Шифрование клиентской сессии и безопасность cookies" }
  ];

  const filteredItems = techItems.filter(item => {
    const categoryMatches = activeCategory === "all" || item.category === activeCategory || (item.category === "all" && activeCategory !== "all");
    const searchMatches = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return categoryMatches && searchMatches;
  });

  return (
    <div className={`border p-6 sm:p-8 rounded-lg transition ${
      isCyber 
        ? "bg-[#181c28] border-dashed border-[#242d3d] text-white" 
        : "bg-white border-neutral-200 text-[#1A1A1A]"
    }`} id="tech-stack-component">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 relative z-10">
        <div>
          <span className="text-[10px] font-mono tracking-widest text-[#8a95a5] uppercase">
            Архитектурный стандарт
          </span>
          <h3 className={`font-sans text-lg sm:text-xl mt-1 font-semibold ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>
            {config.title}
          </h3>
          <p className={`text-xs max-w-xl mt-1.5 leading-relaxed ${isCyber ? "text-[#8a95a5]" : "text-neutral-550"}`}>
            {config.desc}
          </p>
        </div>

        {/* Dynamic Search */}
        <div className="relative w-full md:w-64" id="tech-search-box">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a95a5]" />
          <input
            type="text"
            placeholder="Поиск ПО / технологии..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-8 pr-3 py-1.5 text-xs rounded border transition ${
              isCyber 
                ? "bg-[#0d111d] border-[#242d3d] text-white placeholder-[#5d6878] focus:border-sky-500/50 outline-none" 
                : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400 outline-none"
            }`}
          />
        </div>
      </div>

      {/* Category selector button tabs */}
      <div className="flex flex-wrap gap-1.5 mb-6 relative z-10" id="tech-selector-tabs">
        {[
          { id: "all", label: "Все компоненты" },
          { id: "frontend", label: "Фронтенд" },
          { id: "backend", label: "Бэкенд" },
          { id: "db", label: "Базы данных" },
          { id: "sec", label: "Безопасность" }
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={() => setActiveCategory(btn.id as any)}
            className={`px-3 py-1 text-xs rounded cursor-pointer transition ${
              activeCategory === btn.id
                ? isCyber
                  ? "bg-blue-600 text-white font-semibold"
                  : "bg-[#1A1A1A] text-white"
                : isCyber
                  ? "bg-[#0d111d] text-[#8a95a5] border border-[#242d3d] hover:border-sky-500/30 hover:text-white"
                  : "bg-white text-neutral-500 border border-neutral-200 hover:border-neutral-300"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Grid listing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10" id="tech-elements-grid">
        {filteredItems.map((item, idx) => {
          const IconComponent = item.icon;
          return (
            <div
              key={idx}
              className={`border p-4 rounded-lg group transition duration-200 relative overflow-hidden ${
                isCyber 
                  ? "bg-[#0d111d]/60 border-dashed border-[#242d3d] text-white hover:border-sky-500/50 hover:bg-[#0d111d]" 
                  : "bg-white border-neutral-200 hover:border-neutral-400"
              }`}
            >
              <span className={`absolute top-3 right-4 text-[9px] font-mono ${isCyber ? "text-[#5d6878]" : "text-neutral-400"}`}>
                {item.version}
              </span>

              <div className="flex items-center gap-2.5 mb-2">
                <div className={`p-1.5 rounded transition duration-200 ${
                  isCyber 
                    ? "bg-[#181c28] text-sky-400 group-hover:bg-blue-600 group-hover:text-white" 
                    : "bg-neutral-100 text-neutral-700 group-hover:bg-[#1A1A1A] group-hover:text-white"
                }`}>
                  <IconComponent size={14} />
                </div>
                <h4 className={`font-bold text-xs ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>
                  {item.name}
                </h4>
              </div>

              <p className={`text-xs leading-relaxed ${isCyber ? "text-[#8a95a5]" : "text-neutral-500"}`}>
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
