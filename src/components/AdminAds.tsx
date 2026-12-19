import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Edit3, Trash2, X, Check, Loader2, Megaphone, Code2, Link2, LayoutTemplate } from "lucide-react";
import type { AdIntegration, AdProvider, AdConfig } from "../types";

interface AdminAdsProps {
  theme?: "light" | "cyber";
}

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

const PROVIDERS: { id: AdProvider; title: string; hint: string; icon: typeof Megaphone }[] = [
  { id: "adfox", title: "Adfox", hint: "Рекламный сервер Яндекса: ownerId и параметры p1/p2 из кода блока", icon: LayoutTemplate },
  { id: "yandex_rsya", title: "Яндекс Реклама (РСЯ)", hint: "Рекламная сеть Яндекса: ID блока вида R-A-123456-1", icon: Megaphone },
  { id: "custom_code", title: "Свой код", hint: "Любая другая сеть (VK Реклама и др.): вставьте код блока", icon: Code2 },
  { id: "direct", title: "Прямая реклама", hint: "Баннер напрямую от рекламодателя: заголовок, картинка, ссылка, erid", icon: Link2 },
];

function Switch({ on, onClick, label, dark }: { on: boolean; onClick: () => void; label: string; dark: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative w-9 h-5 rounded-full transition cursor-pointer shrink-0 ${on ? (dark ? "bg-emerald-500" : "bg-emerald-600") : (dark ? "bg-[#2a2c33]" : "bg-neutral-300")}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}

const providerTitle = (id: AdProvider) => PROVIDERS.find(p => p.id === id)?.title || id;

interface AdForm {
  provider: AdProvider;
  name: string;
  is_enabled: boolean;
  config: AdConfig;
}

const emptyForm = (provider: AdProvider): AdForm => ({
  provider,
  name: "",
  is_enabled: true,
  config: provider === "direct" ? { button_text: "Подробнее" } : { height: 250 },
});

export default function AdminAds({ theme = "cyber" }: AdminAdsProps) {
  const dark = theme === "cyber";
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
    iconBtn: dark ? "text-neutral-400 hover:text-white hover:bg-[#25262c]" : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100",
    badge: dark ? "border-[#25262c] text-[#8a95a5]" : "border-neutral-200 text-neutral-500",
  };
  const inputCls = `w-full p-2.5 text-xs rounded-lg border outline-none transition ${ui.input}`;

  const [ads, setAds] = useState<AdIntegration[]>([]);
  const [loading, setLoading] = useState(true);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [picking, setPicking] = useState(false);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<AdForm>(emptyForm("adfox"));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [list, settingsRes] = await Promise.all([
        api<AdIntegration[]>("/api/admin/ads"),
        fetch("/api/settings").then((r): Promise<Record<string, any>> => (r.ok ? r.json() : Promise.resolve({}))),
      ]);
      setAds(list);
      setAdsEnabled(settingsRes.ads_enabled !== false);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleGlobal = async () => {
    const next = !adsEnabled;
    setAdsEnabled(next);
    try {
      await api("/api/settings", "PUT", { ads_enabled: next });
    } catch (e: any) {
      setAdsEnabled(!next);
      alert(e.message);
    }
  };

  const startNew = (provider: AdProvider) => {
    setForm(emptyForm(provider));
    setError("");
    setPicking(false);
    setEditingId("new");
  };

  const startEdit = (ad: AdIntegration) => {
    setForm({ provider: ad.provider, name: ad.name, is_enabled: ad.is_enabled, config: { ...ad.config } });
    setError("");
    setPicking(false);
    setEditingId(ad.id);
  };

  const setConfig = (patch: Partial<AdConfig>) => setForm(f => ({ ...f, config: { ...f.config, ...patch } }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingId === "new") {
        await api("/api/admin/ads", "POST", form);
      } else {
        await api(`/api/admin/ads/${editingId}`, "PUT", form);
      }
      await load();
      setEditingId(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleAd = async (ad: AdIntegration) => {
    try {
      await api(`/api/admin/ads/${ad.id}`, "PUT", { ...ad, is_enabled: !ad.is_enabled });
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const remove = async (ad: AdIntegration) => {
    if (!window.confirm(`Удалить интеграцию «${ad.name}»?`)) return;
    try {
      await api(`/api/admin/ads/${ad.id}`, "DELETE");
      await load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const field = (label: string, node: ReactNode, hint?: string) => (
    <div>
      <label className={ui.label}>{label}</label>
      {node}
      {hint && <p className={`text-[10px] mt-1 leading-relaxed ${ui.muted}`}>{hint}</p>}
    </div>
  );

  const c = form.config;

  return (
    <div className="space-y-6" id="admin-ads-panel">
      {/* Общий выключатель */}
      <div className={`border rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 ${ui.card}`}>
        <div>
          <h3 className={`text-sm font-bold ${ui.title}`}>Показ рекламы на сайте</h3>
          <p className={`text-xs mt-1 leading-relaxed ${ui.muted}`}>
            Реклама отображается только на вкладке «Реклама». Перед входом посетитель видит предупреждение, а сторонние
            скрипты загружаются только после его подтверждения. Общий выключатель скрывает все блоки сразу.
          </p>
        </div>
        <Switch dark={dark} on={adsEnabled} onClick={toggleGlobal} label="Показ рекламы на сайте" />
      </div>

      <div className="flex items-center justify-between">
        <h3 className={`text-sm font-bold ${ui.title}`}>Рекламные интеграции <span className={`font-normal ${ui.muted}`}>({ads.length})</span></h3>
        <button
          onClick={() => { setPicking(p => !p); setEditingId(null); }}
          id="admin-add-ad-btn"
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${ui.primary}`}
        >
          <Plus size={13} /> Подключить
        </button>
      </div>

      {/* Выбор провайдера */}
      {picking && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PROVIDERS.map(p => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                onClick={() => startNew(p.id)}
                className={`text-left border rounded-xl p-4 transition cursor-pointer ${ui.card} ${ui.cardHover}`}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <Icon size={15} className={ui.muted} />
                  <strong className={`text-sm ${ui.title}`}>{p.title}</strong>
                </div>
                <p className={`text-[11px] leading-relaxed ${ui.muted}`}>{p.hint}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Форма */}
      {editingId !== null && (
        <form onSubmit={save} className={`border rounded-xl p-5 sm:p-6 space-y-4 ${ui.card}`} id="ad-form">
          <div className="flex items-center justify-between">
            <h4 className={`text-sm font-bold ${ui.title}`}>
              {editingId === "new" ? "Новая интеграция" : "Редактирование"} · {providerTitle(form.provider)}
            </h4>
            <button type="button" onClick={() => setEditingId(null)} className={`p-1.5 rounded cursor-pointer ${ui.iconBtn}`} aria-label="Закрыть форму">
              <X size={15} />
            </button>
          </div>
          {error && <div className="text-red-400 text-xs font-mono">{error}</div>}

          {field("Название (видно только вам)", (
            <input
              type="text"
              value={form.name}
              maxLength={80}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Например: Баннер партнёра, декабрь"
              className={inputCls}
            />
          ))}

          {form.provider === "adfox" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {field("ownerId", (
                <input type="text" inputMode="numeric" value={c.owner_id || ""} onChange={(e) => setConfig({ owner_id: e.target.value })} placeholder="123456" className={inputCls} />
              ), "Числовой ID аккаунта Adfox из кода блока.")}
              {field("p1", (
                <input type="text" value={c.p1 || ""} maxLength={10} onChange={(e) => setConfig({ p1: e.target.value })} placeholder="abcde" className={inputCls} />
              ))}
              {field("p2", (
                <input type="text" value={c.p2 || ""} maxLength={10} onChange={(e) => setConfig({ p2: e.target.value })} placeholder="fghi" className={inputCls} />
              ))}
            </div>
          )}

          {form.provider === "yandex_rsya" && field("ID блока", (
            <input type="text" value={c.block_id || ""} onChange={(e) => setConfig({ block_id: e.target.value })} placeholder="R-A-123456-1" className={inputCls} />
          ), "Берётся в кабинете Яндекс Рекламы для площадок (раздел «РСЯ» → блоки).")}

          {form.provider === "custom_code" && field("Код рекламного блока", (
            <textarea
              rows={6}
              value={c.html || ""}
              onChange={(e) => setConfig({ html: e.target.value })}
              placeholder="<script>…</script>"
              className={`${inputCls} font-mono resize-y`}
            />
          ), "Код запускается в изолированной рамке и не получает доступа к сайту и его данным. Часть сетей из-за этого может отказаться показывать рекламу.")}

          {(form.provider === "adfox" || form.provider === "yandex_rsya" || form.provider === "custom_code") && (
            <div className="max-w-[160px]">
              {field("Высота блока, px", (
                <input type="number" min={50} max={1200} value={c.height || 250} onChange={(e) => setConfig({ height: Number(e.target.value) })} className={inputCls} />
              ))}
            </div>
          )}

          {form.provider === "direct" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {field("Заголовок", (
                  <input type="text" value={c.title || ""} maxLength={120} onChange={(e) => setConfig({ title: e.target.value })} className={inputCls} />
                ))}
                {field("Рекламодатель", (
                  <input type="text" value={c.advertiser || ""} maxLength={120} onChange={(e) => setConfig({ advertiser: e.target.value })} placeholder="ООО «Ромашка», ИНН …" className={inputCls} />
                ), "Показывается в пометке «Реклама».")}
              </div>
              {field("Текст", (
                <textarea rows={2} maxLength={400} value={c.text || ""} onChange={(e) => setConfig({ text: e.target.value })} className={`${inputCls} resize-none`} />
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {field("Ссылка", (
                  <input type="url" value={c.link || ""} onChange={(e) => setConfig({ link: e.target.value })} placeholder="https://…" className={inputCls} />
                ))}
                {field("Картинка (адрес, необязательно)", (
                  <input type="text" value={c.image_url || ""} onChange={(e) => setConfig({ image_url: e.target.value })} placeholder="https://…/banner.jpg" className={inputCls} />
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {field("Токен erid", (
                  <input type="text" value={c.erid || ""} maxLength={64} onChange={(e) => setConfig({ erid: e.target.value })} className={`${inputCls} font-mono`} />
                ), "Маркировка интернет-рекламы в РФ.")}
                {field("Текст кнопки", (
                  <input type="text" value={c.button_text || ""} maxLength={30} onChange={(e) => setConfig({ button_text: e.target.value })} className={inputCls} />
                ))}
                {field("Показывать с", (
                  <input type="date" value={c.start_date || ""} onChange={(e) => setConfig({ start_date: e.target.value })} className={inputCls} />
                ))}
                {field("Показывать по", (
                  <input type="date" value={c.end_date || ""} onChange={(e) => setConfig({ end_date: e.target.value })} className={inputCls} />
                ))}
              </div>
            </>
          )}

          <div className="flex items-center gap-3">
            <Switch dark={dark} on={form.is_enabled} onClick={() => setForm({ ...form, is_enabled: !form.is_enabled })} label="Интеграция включена" />
            <span className={`text-xs ${ui.muted}`}>{form.is_enabled ? "Включена — показывается на сайте" : "Выключена — сохранится, но не будет показана"}</span>
          </div>

          <div className="flex gap-2">
            <button type="submit" disabled={saving} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${ui.primary}`}>
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              {editingId === "new" ? "Подключить" : "Сохранить"}
            </button>
            <button type="button" onClick={() => setEditingId(null)} className={`px-5 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${ui.ghost}`}>
              Отмена
            </button>
          </div>
        </form>
      )}

      {/* Список */}
      {loading ? (
        <div className={`text-center py-10 text-xs ${ui.muted}`}>Загрузка…</div>
      ) : ads.length === 0 ? (
        <div className={`text-center py-12 text-xs border rounded-xl ${ui.card} ${ui.muted}`}>
          Рекламных интеграций пока нет. Нажмите «Подключить», чтобы добавить Adfox, Яндекс Рекламу или прямую рекламу.
        </div>
      ) : (
        <div className={`border rounded-xl divide-y overflow-hidden ${ui.card} ${dark ? "divide-[#25262c]" : "divide-neutral-200"}`}>
          {ads.map(ad => (
            <div key={ad.id} className={`flex items-center gap-3 p-3 sm:p-4 ${ad.is_enabled ? "" : "opacity-60"}`}>
              <Switch dark={dark} on={ad.is_enabled} onClick={() => toggleAd(ad)} label={`Включить «${ad.name}»`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <strong className={`text-xs ${ui.title}`}>{ad.name}</strong>
                  <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded border ${ui.badge}`}>{providerTitle(ad.provider)}</span>
                </div>
                <p className={`text-[11px] mt-0.5 truncate font-mono ${ui.muted}`}>
                  {ad.provider === "adfox" && `ownerId ${ad.config.owner_id}`}
                  {ad.provider === "yandex_rsya" && ad.config.block_id}
                  {ad.provider === "custom_code" && `${(ad.config.html || "").length} символов кода`}
                  {ad.provider === "direct" && `${ad.config.advertiser}${ad.config.end_date ? ` · до ${ad.config.end_date}` : ""}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-0.5">
                <button onClick={() => startEdit(ad)} title="Редактировать" className={`p-1.5 rounded cursor-pointer transition ${ui.iconBtn}`}>
                  <Edit3 size={14} />
                </button>
                <button onClick={() => remove(ad)} title="Удалить" className="p-1.5 rounded cursor-pointer transition text-neutral-400 hover:text-red-400 hover:bg-red-950/20">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
