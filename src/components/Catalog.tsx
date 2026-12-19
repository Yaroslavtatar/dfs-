import { useState } from "react";
import { Service, User } from "../types";
import { Clock, ArrowRight, Loader2, Plus, Info, X, MessageSquare, ShieldCheck, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface CatalogProps {
  services: Service[];
  user: User | null;
  onOrder: (serviceId: number, contactDetails: string) => Promise<void>;
  onNavigateToAuth: () => void;
  loadingOrderId: number | null;
  theme?: "light" | "cyber";
}

export default function Catalog({ services, user, onOrder, onNavigateToAuth, loadingOrderId, theme = "cyber" }: CatalogProps) {
  const [activeCategory, setActiveCategory] = useState<string>("Все");
  const [orderingService, setOrderingService] = useState<Service | null>(null);
  const [contactInfo, setContactInfo] = useState<string>("");
  const [agreed, setAgreed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Категории строим из самих услуг: новые категории из админки появляются в фильтре автоматически
  const categories = ["Все", ...Array.from(new Set(["Разработка", "Поддержка", "Маркетинг", ...services.map(s => s.category)]))
    .filter(cat => services.some(s => s.category === cat))];

  const isCyber = theme === "cyber";

  const filteredServices = activeCategory === "Все" 
    ? services 
    : services.filter(s => s.category.toLowerCase() === activeCategory.toLowerCase());

  const getDaysText = (days: number) => {
    if (days % 10 === 1 && days % 100 !== 11) {
      return `${days} день`;
    } else if ([2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100)) {
      return `${days} дня`;
    } else {
      return `${days} дней`;
    }
  };

  const handleOpenOrderModal = (service: Service) => {
    if (!user) {
      onNavigateToAuth();
      return;
    }
    setOrderingService(service);
    setContactInfo("");
    setAgreed(false);
  };

  const submitOrder = async () => {
    if (!orderingService) return;
    setIsSubmitting(true);
    await onOrder(orderingService.id, contactInfo);
    setIsSubmitting(false);
    setOrderingService(null);
  };

  return (
    <section className="py-8 px-4 max-w-7xl mx-auto sm:px-6 lg:px-8" id="catalog-section">
      {/* Simple Page Header */}
      <div className="mb-8 select-none" id="catalog-header-clean">
        <h1 className="text-xl sm:text-2xl font-bold font-sans text-white tracking-tight">
          Каталог услуг студии
        </h1>
        <p className="text-xs text-[#8a95a5] mt-1.5 leading-relaxed">
          Выберите комплексную услугу разработки или сопровождения для запуска вашего проекта.
        </p>
      </div>

      {/* Selectel Category Sub-tabs */}
      <div className="border-b border-[#242d3d] mb-8" id="category-tabs-container">
        <div className="flex flex-wrap gap-6 -mb-px" id="category-navigation-tabs">
          {categories.map((cat) => (
            <button
              key={cat}
              id={`cat-filter-${cat.toLowerCase()}`}
              onClick={() => setActiveCategory(cat)}
              className={`pb-3 text-xs sm:text-sm font-medium border-b-2 transition cursor-pointer ${
                activeCategory === cat
                  ? "border-neutral-500 text-white font-bold"
                  : "border-transparent text-[#8a95a5] hover:text-white"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredServices.length === 0 ? (
        <div className="text-center py-16 rounded border border-[#242d3d] bg-[#181c28]">
          <p className="text-[#8a95a5] text-xs sm:text-sm">Услуги в выбранной категории временно отсутствуют.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-10" id="services-grid">
          {filteredServices.map((service) => {
            const isOrderingThis = loadingOrderId === service.id;
            
            return (
              <div
                key={service.id}
                id={`service-card-${service.id}`}
                onClick={() => {
                  if (user) {
                    if (user.role !== "admin" && !isOrderingThis) handleOpenOrderModal(service);
                  } else {
                    onNavigateToAuth();
                  }
                }}
                className="selectel-card border border-[#242d3d] rounded-lg p-5 bg-[#181c28] flex flex-col justify-between hover:border-neutral-500 hover:bg-[#1c2232] transition duration-200 cursor-pointer relative group-card group"
              >
                {/* Micro Category Tag on top right */}
                <div className="absolute top-4 right-4 text-[10px] uppercase font-mono tracking-widest text-[#8a95a5]">
                  {service.category}
                </div>

                <div>
                  {/* Service Title */}
                  <h3 className="text-[14px] font-sans font-bold text-white group-hover:text-sky-400 transition-colors leading-tight pr-14">
                    {service.name}
                  </h3>

                  {/* Body description */}
                  <p className="text-xs text-[#8a95a5] mt-2.5 leading-relaxed">
                    {service.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#242d3d]/50 flex items-center justify-between">
                  <div className="flex flex-col leading-none">
                    <span className="text-[10px] text-[#8a95a5] uppercase tracking-wide mb-1">Срок исполнения</span>
                    <span className="text-xs font-mono font-semibold text-white flex items-center gap-1">
                      <Clock size={11} className="text-sky-400" />
                      {getDaysText(service.delivery_days)}
                    </span>
                  </div>

                  <div className="flex flex-col leading-none text-right">
                    <span className="text-[10px] text-[#8a95a5] uppercase tracking-wide mb-1">
                      {service.price_type === 'price' ? "Цена" : "Примерный бюджет"}
                    </span>
                    <span className="text-sm font-semibold font-mono text-white">
                      {(service.price ?? 0).toLocaleString("ru-RU")} <span className="text-[10px] text-[#8a95a5]">₽</span>
                    </span>
                  </div>
                </div>

                {/* Simple clean card action */}
                <div className="mt-4 flex items-center justify-between">
                  {user ? (
                    user.role === "admin" ? (
                      <div className="text-[10px] font-semibold text-sky-400 bg-sky-950/20 border border-[#25262c]/30 px-2 py-0.5 rounded">
                        Кабинет Администратора
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded border border-neutral-700 group-hover:border-neutral-500 group-hover:text-sky-400 group-hover:bg-sky-500/10 flex items-center justify-center text-[#8a95a5] transition shrink-0">
                          {isOrderingThis ? (
                            <Loader2 size={10} className="animate-spin text-sky-400" />
                          ) : (
                            <Plus size={10} />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-[#8a95a5] group-hover:text-white transition">
                          {isOrderingThis ? "Оформление..." : "Заказать разработку"}
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded border border-neutral-700 group-hover:border-neutral-500 group-hover:text-sky-400 group-hover:bg-sky-500/10 flex items-center justify-center text-[#8a95a5] transition shrink-0">
                        <Plus size={10} />
                      </div>
                      <span className="text-[11px] font-semibold text-[#8a95a5] group-hover:text-white transition flex items-center gap-1">
                        <span>Подробнее</span>
                        <ArrowRight size={9} className="opacity-60" />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div
            onClick={() => {
              if (user && user.role === "admin") return;
              if (!user) {
                onNavigateToAuth();
                return;
              }
              handleOpenOrderModal({
                id: 9999,
                name: "Кастомный проект",
                description: "Индивидуальная разработка под специфичные требования (цена и сроки определяются после согласования ТЗ)",
                price: 0,
                delivery_days: 14,
                category: "Разработка"
              } as Service);
            }}
            className="selectel-card border border-[#25262c]/50 rounded-lg p-5 bg-[#0A1020] flex flex-col justify-between hover:border-neutral-500 transition duration-200 cursor-pointer relative group-card group"
          >
            <div className="absolute top-4 right-4 text-[10px] uppercase font-mono tracking-widest text-[#8a95a5]">
              Индивидуально
            </div>
            <div>
              <h3 className="text-[14px] font-sans font-bold text-white group-hover:text-sky-400 transition-colors leading-tight pr-14">
                Кастомный Заказ
              </h3>
              <p className="text-xs text-[#8a95a5] mt-2.5 leading-relaxed">
                Собственное техническое задание. Проект мечты с уникальным набором функций и нестандартным дизайном.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#242d3d]/50 flex items-center justify-between">
              <div className="flex flex-col leading-none">
                <span className="text-[10px] text-[#8a95a5] uppercase tracking-wide mb-1">Примерный бюджет</span>
                <span className="text-sm font-semibold font-mono text-white">
                  Договорная
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <div className="w-5 h-5 rounded border border-neutral-700 group-hover:border-neutral-500 group-hover:text-sky-400 group-hover:bg-sky-500/10 flex items-center justify-center text-[#8a95a5] transition shrink-0">
                <MessageSquare size={10} />
              </div>
              <span className="text-[11px] font-semibold text-[#8a95a5] group-hover:text-white transition">
                Связаться
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Order Modal */}
      <AnimatePresence>
        {orderingService && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" 
            onClick={() => setOrderingService(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-[#0b0f19] border border-[#242d3d] rounded-2xl w-full max-w-md overflow-hidden relative shadow-2xl" 
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-6">
                   <div>
                     <span className="text-[10px] font-mono uppercase text-sky-400">Форма заказа</span>
                     <h3 className="text-lg font-bold text-white mt-1">{orderingService.name}</h3>
                   </div>
                   <button onClick={() => setOrderingService(null)} className="text-[#8a95a5] hover:text-white transition p-1">
                     <X size={16} />
                   </button>
                </div>

                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-[#8a95a5] mb-2 uppercase tracking-wide">Ваш Username для связи (TG) *</label>
                    <input
                      type="text"
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      className="w-full bg-[#181c28] border border-[#242d3d] text-white text-sm rounded-lg p-3 outline-none focus:border-neutral-500 transition"
                      placeholder="@username или номер"
                    />
                  </div>

                  <div className="p-4 rounded-xl bg-sky-950/20 border border-[#25262c]/40 text-xs text-sky-200">
                    <div className="flex items-center gap-2 mb-2">
                      <ShieldCheck size={14} className="text-sky-400" />
                      <span className="font-bold">Договор и оплата</span>
                    </div>
                    <p className="opacity-80 leading-relaxed font-mono">
                      Оплата услуг производится строго после согласования деталей и подписания договора на разработку/обслуживание.
                    </p>
                  </div>

                  <label className="flex items-start gap-3 cursor-pointer group">
                    <div className="mt-0.5 relative flex items-center justify-center">
                      <input type="checkbox" className="peer sr-only" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                      <div className="w-5 h-5 rounded border border-[#242d3d] bg-[#181c28] peer-checked:bg-sky-500 peer-checked:border-neutral-500 transition flex items-center justify-center">
                         {agreed && <Check size={12} className="text-white" />}
                      </div>
                    </div>
                    <span className="text-xs text-[#8a95a5] group-hover:text-white transition leading-relaxed select-none">
                      Я подтверждаю свое согласие на обработку персональных данных и готов к заключению договора.
                    </span>
                  </label>
                </div>
              </div>
              
              <div className="p-6 pt-5 border-t border-[#242d3d]/50 bg-[#070a12] flex gap-3">
                <button
                  onClick={() => setOrderingService(null)}
                  className="flex-1 py-3 text-xs font-bold rounded-xl bg-[#181c28] text-white hover:bg-[#242d3d] transition"
                >
                  Отмена
                </button>
                <button
                  onClick={submitOrder}
                  disabled={!contactInfo.trim() || !agreed || isSubmitting}
                  className="flex-1 py-3 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-500 text-white transition flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : "Отправить"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
