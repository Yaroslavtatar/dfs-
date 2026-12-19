import { useState, useEffect, useMemo } from "react";
import { Search } from "lucide-react";
import type { Technology, TechCategory } from "../types";
import { techIcon, TECH_CATEGORY_LABELS } from "./techIcons";

interface TechStackProps {
  theme?: "light" | "cyber";
}

type CategoryFilter = "all" | TechCategory;

export default function TechStack({ theme = "cyber" }: TechStackProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [config, setConfig] = useState({
    title: "Инфраструктура веб-студии",
    desc: "Мы собираем проекты на основе современного, открытого и быстрого системного ПО, сводя к нулю риски безопасности и увеличивая производительность сервисов."
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [settingsRes, techRes] = await Promise.all([fetch("/api/settings"), fetch("/api/technologies")]);
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          setConfig(prev => ({
            title: data.studio_infrastructure_title || prev.title,
            desc: data.studio_infrastructure_desc || prev.desc
          }));
        }
        if (techRes.ok) {
          setTechnologies(await techRes.json());
        }
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, []);

  const isCyber = theme === "cyber";

  // Вкладки строим по реально используемым категориям, чтобы не показывать пустые
  const categoryTabs = useMemo(() => {
    const used = new Set(technologies.map(t => t.category));
    const order: TechCategory[] = ["frontend", "backend", "db", "sec", "other"];
    return [
      { id: "all" as CategoryFilter, label: "Все компоненты" },
      ...order.filter(c => used.has(c)).map(c => ({ id: c as CategoryFilter, label: TECH_CATEGORY_LABELS[c] })),
    ];
  }, [technologies]);

  const query = searchQuery.trim().toLowerCase();
  const filteredItems = technologies.filter(item => {
    const categoryMatches = activeCategory === "all" || item.category === activeCategory;
    const searchMatches = !query || item.name.toLowerCase().includes(query) || item.description.toLowerCase().includes(query);
    return categoryMatches && searchMatches;
  });

  // Если администратор скрыл все технологии, блок на главной не показываем
  if (technologies.length === 0) return null;

  return (
    <div className={`border p-6 sm:p-8 rounded-lg transition ${
      isCyber
        ? "bg-[#17181c] border-[#25262c] text-white"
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
          <p className={`text-xs max-w-xl mt-1.5 leading-relaxed ${isCyber ? "text-[#8a95a5]" : "text-neutral-500"}`}>
            {config.desc}
          </p>
        </div>

        <div className="relative w-full md:w-64" id="tech-search-box">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a95a5]" />
          <input
            type="text"
            placeholder="Поиск ПО / технологии..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-8 pr-3 py-1.5 text-xs rounded border transition outline-none ${
              isCyber
                ? "bg-[#121316] border-[#25262c] text-white placeholder-[#5d6878] focus:border-neutral-500"
                : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
            }`}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-6 relative z-10" id="tech-selector-tabs">
        {categoryTabs.map((btn) => (
          <button
            key={btn.id}
            onClick={() => setActiveCategory(btn.id)}
            className={`px-3 py-1 text-xs rounded cursor-pointer transition ${
              activeCategory === btn.id
                ? isCyber
                  ? "bg-white text-[#121316] font-semibold"
                  : "bg-[#1A1A1A] text-white"
                : isCyber
                  ? "bg-[#121316] text-[#8a95a5] border border-[#25262c] hover:border-neutral-500 hover:text-white"
                  : "bg-white text-neutral-500 border border-neutral-200 hover:border-neutral-300"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <p className="text-xs text-[#8a95a5] py-6 text-center">Ничего не найдено.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10" id="tech-elements-grid">
          {filteredItems.map((item) => {
            const IconComponent = techIcon(item.icon);
            return (
              <div
                key={item.id}
                className={`border p-4 rounded-lg group transition duration-200 relative overflow-hidden ${
                  isCyber
                    ? "bg-[#121316] border-[#25262c] text-white hover:border-[#3a3c46] hover:bg-[#1e1f25]"
                    : "bg-white border-neutral-200 hover:border-neutral-400"
                }`}
              >
                {item.version && (
                  <span className={`absolute top-3 right-4 text-[9px] font-mono ${isCyber ? "text-[#5d6878]" : "text-neutral-400"}`}>
                    {item.version}
                  </span>
                )}

                <div className="flex items-center gap-2.5 mb-2">
                  <div className={`p-1.5 rounded transition duration-200 ${
                    isCyber
                      ? "bg-[#1e1f25] text-neutral-300 group-hover:bg-white group-hover:text-[#121316]"
                      : "bg-neutral-100 text-neutral-700 group-hover:bg-[#1A1A1A] group-hover:text-white"
                  }`}>
                    <IconComponent size={14} />
                  </div>
                  <h4 className={`font-bold text-xs ${item.version ? "pr-20" : ""} ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>
                    {item.name}
                  </h4>
                </div>

                {item.description && (
                  <p className={`text-xs leading-relaxed ${isCyber ? "text-[#8a95a5]" : "text-neutral-500"}`}>
                    {item.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
