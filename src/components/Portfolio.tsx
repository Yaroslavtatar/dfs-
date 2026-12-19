import React, { useState } from "react";
import { PortfolioProject, User } from "../types";
import { Plus, Trash2, ArrowUpRight, Filter, AlertCircle, Loader2, Edit } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PortfolioProps {
  projects: PortfolioProject[];
  user: User | null;
  onAddProject: (project: Omit<PortfolioProject, "id" | "created_at">) => Promise<void>;
  onDeleteProject: (id: number) => Promise<void>;
  onEditProject?: (id: number, project: Omit<PortfolioProject, "id" | "created_at">) => Promise<void>;
  theme?: "light" | "cyber";
}

export default function Portfolio({ projects, user, onAddProject, onDeleteProject, onEditProject, theme = "light" }: PortfolioProps) {
  const [activeTab, setActiveTab] = useState<string>("Все");
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null);
  
  // Form input fields
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [category, setCategory] = useState<string>("Web-приложения");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [clientName, setClientName] = useState<string>("");
  const [link, setLink] = useState<string>("");
  
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const isCyber = theme === "cyber";

  const categories = ["Все", "Web-приложения", "Интернет-магазины", "Корпоративные сайты", "Другое"];

  const filteredProjects = activeTab === "Все" 
    ? projects
    : projects.filter(p => p.category.toLowerCase() === activeTab.toLowerCase());

  const handleOpenEdit = (p: PortfolioProject) => {
    setTitle(p.title);
    setDescription(p.description);
    setCategory(p.category);
    setImageUrl(p.image_url);
    setClientName(p.client_name || "");
    setLink(p.link || "");
    setEditingProjectId(p.id);
    setShowAddForm(true);
  };

  const clearForm = () => {
    setTitle("");
    setDescription("");
    setCategory("Web-приложения");
    setImageUrl("");
    setClientName("");
    setLink("");
    setEditingProjectId(null);
    setShowAddForm(false);
    setErrorMsg("");
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !description || !imageUrl) {
      setErrorMsg("Заполните обязательные поля: название, описание и ссылку на изображение!");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      if (editingProjectId && onEditProject) {
        await onEditProject(editingProjectId, {
          title,
          description,
          category,
          image_url: imageUrl,
          client_name: clientName || undefined,
          link: link || undefined
        });
      } else {
        await onAddProject({
          title,
          description,
          category,
          image_url: imageUrl,
          client_name: clientName || undefined,
          link: link || undefined
        });
      }
      clearForm();
    } catch (err: any) {
      setErrorMsg(err.message || "Ошибка сохранения");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="py-16 px-4 max-w-7xl mx-auto sm:px-6 lg:px-8 font-sans" id="portfolio-section">
      <div className="flex flex-col md:flex-row items-center justify-between mb-12 gap-6">
        <div>
          <span className={`text-[10px] font-mono tracking-widest uppercase font-bold ${isCyber ? "text-sky-400" : "text-[#E30613]"}`}>Наши достижения</span>
          <h2 className={`font-sans font-black text-3xl sm:text-4xl mt-1 tracking-tight ${isCyber ? "text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-200 to-sky-400" : "text-[#1C2C40]"}`}>
            Портфолио выполненных работ
          </h2>
          <p className={`mt-2 text-sm max-w-xl ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>
            Ознакомьтесь с успешно реализованными кейсами веб-студии CRYTEAM. Каждое решение спроектировано под индивидуальные коммерческие цели заказчика.
          </p>
        </div>

        {user && user.role === "admin" && (
          <button
            id="toggle-add-portfolio"
            onClick={() => setShowAddForm(!showAddForm)}
            className={`px-5 py-2.5 font-semibold rounded-lg flex items-center gap-2 transition duration-200 cursor-pointer text-xs ${
              isCyber 
                ? "bg-gradient-to-r from-sky-650 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white shadow-[0_0_15px_rgba(56,189,248,0.25)]" 
                : "bg-[#E30613] hover:bg-[#C2040E] text-white"
            }`}
          >
            <Plus size={15} />
            {showAddForm ? "Закрыть форму" : "Добавить работу"}
          </button>
        )}
      </div>

      {/* Admin Add Project Form Modal/Box */}
      {showAddForm && (
        <div className={`p-6 sm:p-8 rounded-3xl mb-12 max-w-2xl mx-auto shadow-xs border ${
          isCyber 
            ? "bg-[#060D25] border-[#1C2C5E] text-white" 
            : "bg-white border-neutral-250 text-[#1A1A1A]"
        }`} id="add-portfolio-box">
          <h3 className={`text-base font-bold mb-4 border-b pb-2 ${isCyber ? "text-white border-[#25262c]" : "text-[#1A1A1A] border-neutral-100"}`}>
            {editingProjectId ? "Редактировать работу" : "Новая работа в портфолио"}
          </h3>
          
          <form onSubmit={handleCreateOrUpdate} className="space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
                <AlertCircle size={15} className="text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-neutral-450 font-bold mb-1">Название проекта *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2.5 outline-none transition ${
                    isCyber 
                      ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                      : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                  }`}
                  placeholder="CRM аналитического учета"
                  required
                />
              </div>

              <div>
                <label className="block text-neutral-450 font-bold mb-1">Категория *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2.5 outline-none cursor-pointer transition ${
                    isCyber 
                      ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                      : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                  }`}
                >
                  <option value="Web-приложения">Web-приложения</option>
                  <option value="Интернет-магазины">Интернет-магазины</option>
                  <option value="Корпоративные сайты">Корпоративные сайты</option>
                  <option value="Другое">Другое</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-neutral-450 font-bold mb-1">Ссылка на обложку *</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2.5 outline-none font-mono transition ${
                    isCyber 
                      ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                      : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                  }`}
                  placeholder="https://images.unsplash.com/..."
                  required
                />
              </div>

              <div>
                <label className="block text-neutral-450 font-bold mb-1">Заказчик (необязательно)</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2.5 outline-none transition ${
                    isCyber 
                      ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                      : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                  }`}
                  placeholder="ООО ФармСоюз"
                />
              </div>
            </div>

            <div>
              <label className="block text-neutral-455 font-bold mb-1">Краткая гиперссылка (необязательно)</label>
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 outline-none font-mono transition ${
                  isCyber 
                    ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                    : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                }`}
                placeholder="https://farmsoyuz.ru"
              />
            </div>

            <div>
              <label className="block text-neutral-455 font-bold mb-1">Краткое описание ТЗ и результатов *</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className={`w-full border rounded-xl px-3 py-2.5 outline-none transition ${
                  isCyber 
                    ? "bg-[#04081B] border-[#1C2C5E] text-white focus:border-neutral-500/50" 
                    : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                }`}
                placeholder="Проектирование архитектуры базы данных, адаптация панели CRM..."
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={clearForm}
                className={`px-4 py-2 border rounded-xl transition cursor-pointer text-xs ${
                  isCyber 
                    ? "border-[#1E2E6E] text-slate-300 hover:bg-[#1E2E6E]/30" 
                    : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`px-6 py-2 font-bold rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 text-xs ${
                  isCyber 
                    ? "bg-sky-650 hover:bg-sky-500 text-white" 
                    : "bg-[#1A1A1A] hover:bg-[#2A2A2A] text-white"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Сохранение...
                  </>
                ) : editingProjectId ? (
                  "Сохранить изменения"
                ) : (
                  "Опубликовать кейс"
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap justify-center gap-1.5 mb-10" id="portfolio-tabs">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveTab(cat)}
            className={`px-5 py-2 text-xs font-semibold rounded-full cursor-pointer transition ${
              activeTab === cat
                ? isCyber 
                  ? "bg-sky-600 text-white shadow-[0_0_15px_rgba(56,189,248,0.4)]"
                  : "bg-[#1A1A1A] text-white shadow-xs"
                : isCyber 
                  ? "bg-[#060D26]/80 text-slate-400 hover:text-sky-400 border border-[#1E2E6E]/60 hover:border-neutral-500/40" 
                  : "bg-white text-neutral-500 hover:text-[#1A1A1A] border border-neutral-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredProjects.length === 0 ? (
        <div className={`text-center py-16 border rounded-3xl ${
          isCyber 
            ? "bg-[#080E24]/60 border-[#1C2C5E] text-slate-405" 
            : "bg-white border-neutral-200 text-neutral-500"
        }`} id="empty-portfolio">
          <p className="text-sm">В портфолио пока нет опубликованных кейсов из этой категории.</p>
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="portfolio-grid">
          <AnimatePresence mode="popLayout">
            {filteredProjects.map((project) => (
              <motion.div
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                key={project.id}
                id={`portfolio-card-${project.id}`}
                className={`border rounded-3xl overflow-hidden group flex flex-col justify-between ${
                  isCyber 
                    ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#25262c] text-white hover:border-neutral-500 hover:shadow-[0_0_30px_rgba(56,189,248,0.12)] transition-colors duration-500 hover:-translate-y-1" 
                    : "bg-white border-neutral-200 text-[#1A1A1A] hover:border-neutral-400 hover:shadow-md transition-all duration-500 hover:-translate-y-1"
                }`}
              >
              <div>
                <div className={`relative aspect-video w-full overflow-hidden ${isCyber ? "bg-[#050A1B]" : "bg-neutral-100"}`}>
                  <img
                    src={project.image_url}
                    alt={project.title}
                    referrerPolicy="no-referrer"
                    className="object-cover w-full h-full transition duration-500 group-hover:scale-[1.03]"
                  />
                  <span className={`absolute top-3 left-3 text-[9px] font-mono uppercase px-2 py-1 rounded-md font-bold border ${isCyber ? "bg-[#091535] text-sky-400 border-neutral-500/20" : "bg-white text-neutral-850 border-neutral-200"}`}>
                    {project.category}
                  </span>
                </div>

                <div className="p-6">
                  {project.client_name && (
                    <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400 block mb-1">
                      Заказчик: {project.client_name}
                    </span>
                  )}
                  <h3 className={`font-serif italic font-semibold text-lg transition ${isCyber ? "text-white" : "text-[#1A1A1A] group-hover:text-neutral-700"}`}>
                    {project.title}
                  </h3>
                  <p className={`mt-2.5 text-xs sm:text-sm leading-relaxed ${isCyber ? "text-slate-350" : "text-neutral-550"}`}>
                    {project.description}
                  </p>
                </div>
              </div>

              <div className="p-6 pt-0 mt-auto flex items-center justify-between">
                {project.link ? (
                  <a
                    href={project.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:underline ${isCyber ? "text-sky-400" : "text-[#1A1A1A]"}`}
                  >
                    <span>Перейти на сайт</span>
                    <ArrowUpRight size={13} />
                  </a>
                ) : (
                  <span className="text-[10px] font-mono text-neutral-400">Локальный продукт</span>
                )}

                {user && user.role === "admin" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenEdit(project)}
                      className={`p-2 rounded-xl transition cursor-pointer border ${isCyber ? "bg-[#081230] text-slate-400 hover:text-sky-400 border-[#25262c] hover:bg-sky-900/20" : "p-2 text-neutral-450 hover:text-sky-500 bg-neutral-50 hover:bg-sky-50 border border-neutral-150"}`}
                      title="Редактировать работу"
                    >
                      <Edit size={13} />
                    </button>
                    <button
                      id={`btn-delete-portfolio-${project.id}`}
                      onClick={() => onDeleteProject(project.id)}
                      className={`p-2 rounded-xl transition cursor-pointer border ${isCyber ? "bg-[#081230] text-slate-400 hover:text-red-400 border-[#25262c] hover:bg-red-950/20" : "p-2 text-neutral-450 hover:text-red-500 bg-neutral-50 hover:bg-red-50 border border-neutral-150"}`}
                      title="Удалить работу"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    )}
    </section>
  );
}
