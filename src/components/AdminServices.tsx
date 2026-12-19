import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus, Edit3, Trash2, Eye, EyeOff, ArrowUp, ArrowDown, Search, X, Check, Loader2,
} from "lucide-react";
import type { Service, Technology, TechCategory } from "../types";
import { TECH_ICON_MAP, TECH_ICON_LABELS, TECH_CATEGORY_LABELS, techIcon } from "./techIcons";

interface AdminServicesProps {
  theme?: "light" | "cyber";
  /** Вызывается после любого изменения услуг, чтобы публичный каталог обновился без перезагрузки */
  onServicesChanged: () => void;
}

const DEFAULT_CATEGORIES = ["Разработка", "Поддержка", "Маркетинг"];
const NEW_CATEGORY = "__new__";

async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-auth-token": localStorage.getItem("cryteam_token") || "",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Ошибка запроса");
  return data as T;
}

interface ServiceForm {
  name: string;
  description: string;
  price: number;
  price_type: "price" | "budget";
  category: string;
  delivery_days: number;
  is_active: boolean;
}

const emptyServiceForm: ServiceForm = {
  name: "",
  description: "",
  price: 10000,
  price_type: "budget",
  category: DEFAULT_CATEGORIES[0],
  delivery_days: 7,
  is_active: true,
};

interface TechForm {
  name: string;
  category: TechCategory;
  version: string;
  description: string;
  icon: string;
  is_visible: boolean;
}

const emptyTechForm: TechForm = {
  name: "",
  category: "frontend",
  version: "",
  description: "",
  icon: "code",
  is_visible: true,
};

export default function AdminServices({ theme = "cyber", onServicesChanged }: AdminServicesProps) {
  const dark = theme === "cyber";
  const [section, setSection] = useState<"services" | "technologies">("services");

  // Единый набор классов, чтобы оба раздела выглядели одинаково и тема переключалась в одном месте
  const ui = {
    card: dark ? "bg-[#17181c] border-[#25262c]" : "bg-white border-neutral-200",
    cardHover: dark ? "hover:border-[#3a3c46]" : "hover:border-neutral-300",
    input: dark
      ? "bg-[#121316] border-[#25262c] text-white placeholder-[#5d6878] focus:border-neutral-500"
      : "bg-white border-neutral-200 text-[#1A1A1A] focus:border-neutral-400",
    label: "block text-[10px] uppercase font-mono text-neutral-400 mb-1",
    title: dark ? "text-white" : "text-[#1A1A1A]",
    muted: dark ? "text-[#8a95a5]" : "text-neutral-500",
    primary: dark ? "bg-white text-[#121316] hover:bg-neutral-200" : "bg-[#1A1A1A] text-white hover:bg-[#2A2A2A]",
    ghost: dark
      ? "bg-[#1e1f25] border border-[#25262c] text-neutral-300 hover:text-white hover:border-[#3a3c46]"
      : "bg-white border border-neutral-200 text-neutral-600 hover:text-neutral-900 hover:border-neutral-300",
    iconBtn: dark
      ? "text-neutral-400 hover:text-white hover:bg-[#25262c]"
      : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100",
    chipOn: dark ? "bg-white text-[#121316] border-white" : "bg-[#1A1A1A] text-white border-[#1A1A1A]",
    chipOff: dark
      ? "bg-[#121316] text-[#8a95a5] border-[#25262c] hover:text-white hover:border-[#3a3c46]"
      : "bg-white text-neutral-500 border-neutral-200 hover:border-neutral-300",
  };
  const inputCls = `w-full p-2.5 text-xs rounded-lg border outline-none transition ${ui.input}`;

  /* ───────── Услуги ───────── */
  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("Все");
  const [editingServiceId, setEditingServiceId] = useState<number | "new" | null>(null);
  const [serviceForm, setServiceForm] = useState<ServiceForm>(emptyServiceForm);
  const [customCategory, setCustomCategory] = useState("");
  const [serviceError, setServiceError] = useState("");
  const [savingService, setSavingService] = useState(false);

  const loadServices = async () => {
    try {
      setServices(await api<Service[]>("/api/admin/services"));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingServices(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    services.forEach(s => set.add(s.category));
    return Array.from(set);
  }, [services]);

  const visibleServices = services.filter(s => {
    const q = serviceQuery.trim().toLowerCase();
    const matchesQuery = !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    const matchesCategory = serviceCategoryFilter === "Все" || s.category === serviceCategoryFilter;
    return matchesQuery && matchesCategory;
  });

  const startNewService = () => {
    setServiceForm(emptyServiceForm);
    setCustomCategory("");
    setServiceError("");
    setEditingServiceId("new");
  };

  const startEditService = (s: Service) => {
    setServiceForm({
      name: s.name,
      description: s.description,
      price: s.price,
      price_type: s.price_type === "price" ? "price" : "budget",
      category: s.category,
      delivery_days: s.delivery_days,
      is_active: s.is_active !== 0,
    });
    setCustomCategory("");
    setServiceError("");
    setEditingServiceId(s.id);
  };

  const closeServiceForm = () => {
    setEditingServiceId(null);
    setServiceError("");
  };

  const saveService = async (e: FormEvent) => {
    e.preventDefault();
    const category = serviceForm.category === NEW_CATEGORY ? customCategory.trim() : serviceForm.category;
    if (!serviceForm.name.trim() || !serviceForm.description.trim() || !category) {
      setServiceError("Заполните название, описание и категорию");
      return;
    }
    setSavingService(true);
    setServiceError("");
    try {
      const payload = { ...serviceForm, category };
      if (editingServiceId === "new") {
        await api("/api/services", "POST", payload);
      } else {
        await api(`/api/services/${editingServiceId}`, "PUT", payload);
      }
      await loadServices();
      onServicesChanged();
      closeServiceForm();
    } catch (err: any) {
      setServiceError(err.message);
    } finally {
      setSavingService(false);
    }
  };

  const toggleServiceActive = async (s: Service) => {
    try {
      await api(`/api/services/${s.id}`, "PUT", { ...s, is_active: s.is_active === 0 });
      await loadServices();
      onServicesChanged();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const deleteService = async (s: Service) => {
    if (!window.confirm(`Удалить услугу «${s.name}»? Её можно просто скрыть из каталога — тогда данные сохранятся.`)) return;
    try {
      await api(`/api/services/${s.id}`, "DELETE");
      await loadServices();
      onServicesChanged();
    } catch (err: any) {
      alert(err.message);
    }
  };

  /* ───────── Технологии ───────── */
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [loadingTech, setLoadingTech] = useState(true);
  const [editingTechId, setEditingTechId] = useState<number | "new" | null>(null);
  const [techForm, setTechForm] = useState<TechForm>(emptyTechForm);
  const [techError, setTechError] = useState("");
  const [savingTech, setSavingTech] = useState(false);

  const loadTechnologies = async () => {
    try {
      setTechnologies(await api<Technology[]>("/api/admin/technologies"));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingTech(false);
    }
  };

  useEffect(() => {
    loadServices();
    loadTechnologies();
  }, []);

  const startNewTech = () => {
    setTechForm(emptyTechForm);
    setTechError("");
    setEditingTechId("new");
  };

  const startEditTech = (t: Technology) => {
    setTechForm({
      name: t.name,
      category: t.category,
      version: t.version,
      description: t.description,
      icon: t.icon,
      is_visible: t.is_visible !== 0,
    });
    setTechError("");
    setEditingTechId(t.id);
  };

  const saveTech = async (e: FormEvent) => {
    e.preventDefault();
    if (!techForm.name.trim()) {
      setTechError("Укажите название технологии");
      return;
    }
    setSavingTech(true);
    setTechError("");
    try {
      if (editingTechId === "new") {
        await api("/api/admin/technologies", "POST", techForm);
      } else {
        const current = technologies.find(t => t.id === editingTechId);
        await api(`/api/admin/technologies/${editingTechId}`, "PUT", { ...techForm, sort_order: current?.sort_order ?? 0 });
      }
      await loadTechnologies();
      setEditingTechId(null);
    } catch (err: any) {
      setTechError(err.message);
    } finally {
      setSavingTech(false);
    }
  };

  const toggleTechVisible = async (t: Technology) => {
    try {
      await api(`/api/admin/technologies/${t.id}`, "PUT", { ...t, is_visible: t.is_visible === 0 });
      await loadTechnologies();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const deleteTech = async (t: Technology) => {
    if (!window.confirm(`Удалить технологию «${t.name}»?`)) return;
    try {
      await api(`/api/admin/technologies/${t.id}`, "DELETE");
      await loadTechnologies();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Меняем местами sort_order с соседом: порядок на сайте совпадает с порядком в этом списке
  const moveTech = async (index: number, dir: -1 | 1) => {
    const a = technologies[index];
    const b = technologies[index + dir];
    if (!a || !b) return;
    // Если у двух записей одинаковый sort_order, обмен ничего не изменит — разводим значения
    const aOrder = a.sort_order === b.sort_order ? b.sort_order + dir : b.sort_order;
    try {
      await api(`/api/admin/technologies/${a.id}`, "PUT", { ...a, sort_order: aOrder });
      await api(`/api/admin/technologies/${b.id}`, "PUT", { ...b, sort_order: a.sort_order });
      await loadTechnologies();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const sectionTab = (id: "services" | "technologies", label: string, count: number) => (
    <button
      onClick={() => setSection(id)}
      id={`admin-services-section-${id}`}
      className={`px-4 py-2 text-xs font-semibold rounded-lg border transition cursor-pointer ${
        section === id ? ui.chipOn : ui.chipOff
      }`}
    >
      {label} <span className="opacity-60 ml-1">{count}</span>
    </button>
  );

  return (
    <div className="space-y-6" id="admin-services-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {sectionTab("services", "Услуги", services.length)}
          {sectionTab("technologies", "Технологии", technologies.length)}
        </div>
        <button
          onClick={section === "services" ? startNewService : startNewTech}
          id="admin-add-service-btn"
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${ui.primary}`}
        >
          <Plus size={13} /> {section === "services" ? "Новая услуга" : "Новая технология"}
        </button>
      </div>

      {/* ───────── УСЛУГИ ───────── */}
      {section === "services" && (
        <>
          {editingServiceId !== null && (
            <form onSubmit={saveService} className={`p-5 sm:p-6 border rounded-xl space-y-4 ${ui.card}`} id="add-service-form">
              <div className="flex items-center justify-between">
                <h4 className={`font-bold text-sm ${ui.title}`}>
                  {editingServiceId === "new" ? "Новая услуга" : "Редактирование услуги"}
                </h4>
                <button type="button" onClick={closeServiceForm} className={`p-1.5 rounded cursor-pointer ${ui.iconBtn}`} aria-label="Закрыть форму">
                  <X size={15} />
                </button>
              </div>
              {serviceError && <div className="text-red-400 text-xs font-mono">{serviceError}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={ui.label}>Название</label>
                  <input
                    type="text"
                    value={serviceForm.name}
                    onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                    placeholder="Например: Разработка Telegram-бота"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={ui.label}>Категория</label>
                  <select
                    value={serviceForm.category}
                    onChange={(e) => setServiceForm({ ...serviceForm, category: e.target.value })}
                    className={inputCls}
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    <option value={NEW_CATEGORY}>+ Новая категория…</option>
                  </select>
                  {serviceForm.category === NEW_CATEGORY && (
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Название категории"
                      maxLength={40}
                      className={`${inputCls} mt-2`}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={ui.label}>Тип цены</label>
                  <select
                    value={serviceForm.price_type}
                    onChange={(e) => setServiceForm({ ...serviceForm, price_type: e.target.value as "price" | "budget" })}
                    className={inputCls}
                  >
                    <option value="price">Фиксированная цена</option>
                    <option value="budget">Приблизительный бюджет</option>
                  </select>
                </div>
                <div>
                  <label className={ui.label}>Сумма, ₽</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceForm.price}
                    onChange={(e) => setServiceForm({ ...serviceForm, price: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={ui.label}>Срок, дней</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceForm.delivery_days}
                    onChange={(e) => setServiceForm({ ...serviceForm, delivery_days: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={ui.label}>Описание — что входит в стоимость</label>
                <textarea
                  rows={3}
                  value={serviceForm.description}
                  onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <label className={`flex items-center gap-2 text-xs cursor-pointer select-none ${ui.muted}`}>
                <input
                  type="checkbox"
                  checked={serviceForm.is_active}
                  onChange={(e) => setServiceForm({ ...serviceForm, is_active: e.target.checked })}
                  className="accent-neutral-400"
                />
                Показывать в публичном каталоге
              </label>

              <div className="flex gap-2">
                <button type="submit" disabled={savingService} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${ui.primary}`}>
                  {savingService ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {editingServiceId === "new" ? "Добавить услугу" : "Сохранить"}
                </button>
                <button type="button" onClick={closeServiceForm} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${ui.ghost}`}>
                  Отмена
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a95a5]" />
              <input
                type="text"
                value={serviceQuery}
                onChange={(e) => setServiceQuery(e.target.value)}
                placeholder="Поиск по услугам…"
                className={`${inputCls} pl-8`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["Все", ...categories].map(c => (
                <button
                  key={c}
                  onClick={() => setServiceCategoryFilter(c)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition cursor-pointer ${serviceCategoryFilter === c ? ui.chipOn : ui.chipOff}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {loadingServices ? (
            <div className={`text-center py-10 text-xs ${ui.muted}`}>Загрузка…</div>
          ) : visibleServices.length === 0 ? (
            <div className={`text-center py-10 text-xs border rounded-xl ${ui.card} ${ui.muted}`}>
              {services.length === 0 ? "В каталоге пока нет услуг." : "Ничего не найдено."}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleServices.map(s => {
                const hidden = s.is_active === 0;
                return (
                  <div
                    key={s.id}
                    className={`border rounded-xl p-4 transition flex flex-col gap-3 ${ui.card} ${ui.cardHover} ${hidden ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className={`text-sm ${ui.title}`}>{s.name}</strong>
                          {hidden && (
                            <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded border ${dark ? "border-[#25262c] text-[#8a95a5]" : "border-neutral-200 text-neutral-500"}`}>
                              скрыта
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] leading-relaxed mt-1 line-clamp-2 ${ui.muted}`}>{s.description}</p>
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          onClick={() => toggleServiceActive(s)}
                          title={hidden ? "Показать в каталоге" : "Скрыть из каталога"}
                          className={`p-1.5 rounded cursor-pointer transition ${ui.iconBtn}`}
                        >
                          {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button
                          id={`edit-service-btn-${s.id}`}
                          onClick={() => startEditService(s)}
                          title="Редактировать"
                          className={`p-1.5 rounded cursor-pointer transition ${ui.iconBtn}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          id={`delete-service-btn-${s.id}`}
                          onClick={() => deleteService(s)}
                          title="Удалить"
                          className="p-1.5 rounded cursor-pointer transition text-neutral-400 hover:text-red-400 hover:bg-red-950/20"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono pt-3 border-t ${dark ? "border-[#25262c]" : "border-neutral-200"} ${ui.muted}`}>
                      <span>{s.category}</span>
                      <span className={ui.title}>{s.price.toLocaleString("ru-RU")} ₽{s.price_type === "price" ? "" : " (бюджет)"}</span>
                      <span>{s.delivery_days} дн.</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ───────── ТЕХНОЛОГИИ ───────── */}
      {section === "technologies" && (
        <>
          <p className={`text-xs leading-relaxed ${ui.muted}`}>
            Эти технологии показываются на главной в блоке «Инфраструктура». Порядок в списке совпадает с порядком на сайте.
            Заголовок и описание блока меняются во вкладке «Инфраструктура и Настройки».
          </p>

          {editingTechId !== null && (
            <form onSubmit={saveTech} className={`p-5 sm:p-6 border rounded-xl space-y-4 ${ui.card}`} id="tech-form">
              <div className="flex items-center justify-between">
                <h4 className={`font-bold text-sm ${ui.title}`}>
                  {editingTechId === "new" ? "Новая технология" : "Редактирование технологии"}
                </h4>
                <button type="button" onClick={() => setEditingTechId(null)} className={`p-1.5 rounded cursor-pointer ${ui.iconBtn}`} aria-label="Закрыть форму">
                  <X size={15} />
                </button>
              </div>
              {techError && <div className="text-red-400 text-xs font-mono">{techError}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className={ui.label}>Название</label>
                  <input
                    type="text"
                    value={techForm.name}
                    maxLength={80}
                    onChange={(e) => setTechForm({ ...techForm, name: e.target.value })}
                    placeholder="Например: PostgreSQL"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={ui.label}>Версия / метка</label>
                  <input
                    type="text"
                    value={techForm.version}
                    maxLength={40}
                    onChange={(e) => setTechForm({ ...techForm, version: e.target.value })}
                    placeholder="v16.x"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={ui.label}>Категория</label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(TECH_CATEGORY_LABELS) as TechCategory[]).map(c => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setTechForm({ ...techForm, category: c })}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition cursor-pointer ${techForm.category === c ? ui.chipOn : ui.chipOff}`}
                    >
                      {TECH_CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={ui.label}>Описание</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={techForm.description}
                  onChange={(e) => setTechForm({ ...techForm, description: e.target.value })}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <div>
                <label className={ui.label}>Иконка</label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(TECH_ICON_MAP).map(key => {
                    const Icon = TECH_ICON_MAP[key];
                    return (
                      <button
                        type="button"
                        key={key}
                        title={TECH_ICON_LABELS[key]}
                        onClick={() => setTechForm({ ...techForm, icon: key })}
                        className={`p-2.5 rounded-lg border transition cursor-pointer ${techForm.icon === key ? ui.chipOn : ui.chipOff}`}
                      >
                        <Icon size={15} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className={`flex items-center gap-2 text-xs cursor-pointer select-none ${ui.muted}`}>
                <input
                  type="checkbox"
                  checked={techForm.is_visible}
                  onChange={(e) => setTechForm({ ...techForm, is_visible: e.target.checked })}
                  className="accent-neutral-400"
                />
                Показывать на сайте
              </label>

              <div className="flex gap-2">
                <button type="submit" disabled={savingTech} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${ui.primary}`}>
                  {savingTech ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {editingTechId === "new" ? "Добавить" : "Сохранить"}
                </button>
                <button type="button" onClick={() => setEditingTechId(null)} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${ui.ghost}`}>
                  Отмена
                </button>
              </div>
            </form>
          )}

          {loadingTech ? (
            <div className={`text-center py-10 text-xs ${ui.muted}`}>Загрузка…</div>
          ) : technologies.length === 0 ? (
            <div className={`text-center py-10 text-xs border rounded-xl ${ui.card} ${ui.muted}`}>
              Технологий пока нет — блок на главной скрыт.
            </div>
          ) : (
            <div className={`border rounded-xl divide-y overflow-hidden ${ui.card} ${dark ? "divide-[#25262c]" : "divide-neutral-200"}`}>
              {technologies.map((t, index) => {
                const Icon = techIcon(t.icon);
                const hidden = t.is_visible === 0;
                return (
                  <div key={t.id} className={`flex items-center gap-3 p-3 sm:p-4 ${hidden ? "opacity-60" : ""}`}>
                    <div className="flex flex-col">
                      <button
                        onClick={() => moveTech(index, -1)}
                        disabled={index === 0}
                        title="Выше"
                        className={`p-0.5 rounded cursor-pointer disabled:opacity-25 disabled:cursor-default ${ui.iconBtn}`}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        onClick={() => moveTech(index, 1)}
                        disabled={index === technologies.length - 1}
                        title="Ниже"
                        className={`p-0.5 rounded cursor-pointer disabled:opacity-25 disabled:cursor-default ${ui.iconBtn}`}
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>
                    <div className={`p-2 rounded-lg shrink-0 ${dark ? "bg-[#1e1f25] text-neutral-300" : "bg-neutral-100 text-neutral-700"}`}>
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className={`text-xs ${ui.title}`}>{t.name}</strong>
                        {t.version && <span className={`text-[10px] font-mono ${ui.muted}`}>{t.version}</span>}
                        <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded border ${dark ? "border-[#25262c] text-[#8a95a5]" : "border-neutral-200 text-neutral-500"}`}>
                          {TECH_CATEGORY_LABELS[t.category] || t.category}
                        </span>
                        {hidden && <span className={`text-[9px] uppercase font-mono ${ui.muted}`}>скрыта</span>}
                      </div>
                      {t.description && <p className={`text-[11px] mt-0.5 truncate ${ui.muted}`}>{t.description}</p>}
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <button
                        onClick={() => toggleTechVisible(t)}
                        title={hidden ? "Показать на сайте" : "Скрыть с сайта"}
                        className={`p-1.5 rounded cursor-pointer transition ${ui.iconBtn}`}
                      >
                        {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                      <button onClick={() => startEditTech(t)} title="Редактировать" className={`p-1.5 rounded cursor-pointer transition ${ui.iconBtn}`}>
                        <Edit3 size={14} />
                      </button>
                      <button onClick={() => deleteTech(t)} title="Удалить" className="p-1.5 rounded cursor-pointer transition text-neutral-400 hover:text-red-400 hover:bg-red-950/20">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
