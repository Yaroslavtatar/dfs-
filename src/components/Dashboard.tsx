import React, { useMemo, useState } from "react";
import { Order, Notification, User } from "../types";
import {
  AlertCircle, ArrowRight, Bell, BellOff, Briefcase, Check, CheckCircle2, Clock, CreditCard,
  ExternalLink, FileText, Mail, MessageCircle, RefreshCw, Send, ShieldCheck, X, Receipt
} from "lucide-react";
import InvoiceModal from "./InvoiceModal";
import Icon8 from "./Icon8";
import { AnimatePresence } from "motion/react";
import {
  STATUS_FLOW, STATUS_META, StatusMeta, INVOICE_STATE_META, getInvoiceNumber, getInvoiceState,
  getOrderProgress, getStatusMeta, getStatusStep, formatDate, formatDateTime, formatRub
} from "../lib/orderStatus";

interface DashboardProps {
  user: User;
  orders: Order[];
  notifications: Notification[];
  onPayOrder?: (id: number, cardDetails: { cardNumber: string; cardHolder: string; secureCode: string }) => Promise<void>;
  onPayYookassa?: (id: number) => Promise<string>;
  onMarkNotificationRead: (id: number) => Promise<void>;
  onClearNotifications: () => Promise<void>;
  onRefreshData: () => void;
  theme?: "light" | "cyber";
}

type TabId = "services" | "invoices" | "notifications" | "help";
type ServiceFilter = "all" | "active" | "done" | "cancelled";
type InvoiceFilter = "all" | "to_pay" | "paid";

const ACTIVE_STATUSES: Order["status"][] = ["pending", "accepted", "in_progress", "testing"];
const DONE_STATUSES: Order["status"][] = ["completed", "delivered"];

/* ───────────────────────── мелкие компоненты ───────────────────────── */

function toneClasses(tone: StatusMeta["tone"], dark: boolean): string {
  if (dark) {
    switch (tone) {
      case "info": return "bg-sky-500/10 text-sky-300 border-neutral-500/25";
      case "warning": return "bg-amber-500/10 text-amber-300 border-amber-500/25";
      case "success": return "bg-emerald-500/10 text-emerald-300 border-emerald-500/25";
      case "danger": return "bg-red-500/10 text-red-300 border-red-500/25";
      default: return "bg-white/5 text-neutral-300 border-white/10";
    }
  }
  switch (tone) {
    case "info": return "bg-sky-50 text-sky-700 border-neutral-500";
    case "warning": return "bg-amber-50 text-amber-800 border-amber-200";
    case "success": return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "danger": return "bg-red-50 text-red-700 border-red-200";
    default: return "bg-neutral-100 text-neutral-600 border-neutral-200";
  }
}

function Badge({ tone, dark, icon, children }: { tone: StatusMeta["tone"]; dark: boolean; icon?: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${toneClasses(tone, dark)}`}>
      {icon && <Icon8 name={icon} size={16} fallback={Clock} />}
      {children}
    </span>
  );
}

function ProgressBar({ value, dark, tone }: { value: number; dark: boolean; tone: StatusMeta["tone"] }) {
  const fill =
    tone === "success" ? "bg-emerald-500" :
    tone === "danger" ? "bg-red-500" :
    tone === "warning" ? "bg-amber-500" :
    dark ? "bg-sky-500" : "bg-neutral-900";
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={`h-2 w-full rounded-full overflow-hidden ${dark ? "bg-[#25262c]" : "bg-neutral-200"}`}
    >
      <div className={`h-full rounded-full transition-all duration-500 ${fill}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function StatusTimeline({ status, dark }: { status: Order["status"]; dark: boolean }) {
  const current = getStatusStep(status);
  const finished = status === "delivered";
  const accent = dark ? "bg-sky-500 border-neutral-500" : "bg-neutral-900 border-neutral-900";
  const accentText = dark ? "text-sky-300" : "text-neutral-900";
  const idleCircle = dark ? "bg-[#17181c] border-[#3a3c46] text-neutral-500" : "bg-white border-neutral-300 text-neutral-400";
  const idleLine = dark ? "bg-[#25262c]" : "bg-neutral-200";

  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <ol className="flex items-start min-w-[560px]" aria-label="Этапы заказа">
        {STATUS_FLOW.map((step, i) => {
          const done = i < current || (finished && i === current);
          const active = i === current && !finished;
          return (
            <li key={step} className="relative flex-1 flex flex-col items-center text-center" aria-current={active ? "step" : undefined}>
              {i > 0 && (
                <span className={`absolute top-[11px] right-1/2 w-full h-0.5 ${i <= current ? (dark ? "bg-sky-500" : "bg-neutral-900") : idleLine}`} />
              )}
              <span
                className={`relative z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${
                  done ? `${accent} text-white` : active ? `${dark ? "bg-[#17181c] border-neutral-500 text-sky-300" : "bg-white border-neutral-900 text-neutral-900"} ring-4 ${dark ? "ring-neutral-500/15" : "ring-neutral-900/10"}` : idleCircle
                }`}
              >
                {done ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className={`mt-2 px-1 text-[11px] leading-tight ${active ? `font-bold ${accentText}` : done ? (dark ? "text-neutral-300" : "text-neutral-700") : (dark ? "text-neutral-500" : "text-neutral-400")}`}>
                {STATUS_META[step].label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ───────────────────────── основной компонент ───────────────────────── */

export default function Dashboard({
  user,
  orders,
  notifications,
  onPayYookassa,
  onMarkNotificationRead,
  onClearNotifications,
  onRefreshData,
  theme = "light"
}: DashboardProps) {
  const dark = theme === "cyber";

  const [activeTab, setActiveTab] = useState<TabId>("services");
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("all");
  const [invoiceFilter, setInvoiceFilter] = useState<InvoiceFilter>("all");
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isRedirecting, setIsRedirecting] = useState<boolean>(false);
  const [viewingInvoiceOrderId, setViewingInvoiceOrderId] = useState<number | null>(null);

  const ui = {
    card: dark ? "bg-[#17181c] border-[#25262c]" : "bg-white border-neutral-200",
    soft: dark ? "bg-[#1e1f25] border-[#25262c]" : "bg-neutral-50 border-neutral-200",
    text: dark ? "text-neutral-100" : "text-neutral-900",
    muted: dark ? "text-neutral-400" : "text-neutral-500",
    faint: dark ? "text-neutral-500" : "text-neutral-400",
    divider: dark ? "border-[#25262c]" : "border-neutral-200",
    rowHover: dark ? "hover:bg-[#1e1f25]" : "hover:bg-neutral-50",
    primary: dark ? "bg-sky-600 hover:bg-sky-500 text-white" : "bg-[#1A1A1A] hover:bg-[#2A2A2A] text-white",
    ghost: dark ? "border-[#2f3139] text-neutral-200 hover:bg-[#1e1f25]" : "border-neutral-200 text-neutral-700 hover:bg-neutral-50",
    tabOn: dark ? "text-white border-neutral-500" : "text-neutral-900 border-neutral-900",
    tabOff: dark ? "text-neutral-400 hover:text-neutral-200 border-transparent" : "text-neutral-500 hover:text-neutral-800 border-transparent",
    chipOn: dark ? "bg-sky-500/15 text-sky-300 border-neutral-500/30" : "bg-neutral-900 text-white border-neutral-900",
    chipOff: dark ? "border-[#2f3139] text-neutral-400 hover:text-neutral-200" : "border-neutral-200 text-neutral-500 hover:text-neutral-800",
  };

  const sortedOrders = useMemo(() => [...orders].sort((a, b) => b.id - a.id), [orders]);
  const unreadCount = notifications.filter(n => n.read === 0).length;

  const stats = useMemo(() => {
    const active = orders.filter(o => ACTIVE_STATUSES.includes(o.status)).length;
    let toPay = 0;
    let paid = 0;
    let toPayCount = 0;
    for (const o of orders) {
      const state = getInvoiceState(o);
      if (state === "paid") paid += o.price || 0;
      else if (state !== "cancelled") { toPay += o.price || 0; toPayCount++; }
    }
    return { active, toPay, paid, toPayCount };
  }, [orders]);

  const serviceCounts = {
    all: orders.length,
    active: orders.filter(o => ACTIVE_STATUSES.includes(o.status)).length,
    done: orders.filter(o => DONE_STATUSES.includes(o.status)).length,
    cancelled: orders.filter(o => o.status === "cancelled").length,
  };

  const visibleServices = sortedOrders.filter(o => {
    if (serviceFilter === "active") return ACTIVE_STATUSES.includes(o.status);
    if (serviceFilter === "done") return DONE_STATUSES.includes(o.status);
    if (serviceFilter === "cancelled") return o.status === "cancelled";
    return true;
  });

  const invoiceCounts = {
    all: orders.length,
    to_pay: orders.filter(o => ["unpaid", "awaiting_approval"].includes(getInvoiceState(o))).length,
    paid: orders.filter(o => getInvoiceState(o) === "paid").length,
  };

  const visibleInvoices = sortedOrders.filter(o => {
    const state = getInvoiceState(o);
    if (invoiceFilter === "to_pay") return state === "unpaid" || state === "awaiting_approval";
    if (invoiceFilter === "paid") return state === "paid";
    return true;
  });

  const handleConnectTelegram = async () => {
    try {
      const dbToken = localStorage.getItem("cryteam_token") || "";
      const res = await fetch("/api/user/telegram-link", { headers: { "x-auth-token": dbToken } });
      const data = await res.json();
      if (data.link) {
        window.open(data.link, "_blank");
      } else {
        alert("Модуль уведомлений временно недоступен или еще не настроен администратором.");
      }
    } catch (e) {
      alert("Не удалось подключиться к боту.");
    }
  };

  const closePayModal = () => {
    setPayingOrderId(null);
    setErrorMsg("");
  };

  const handleRedirectPayment = async (orderId: number) => {
    if (!onPayYookassa) {
      setErrorMsg("Онлайн-оплата сейчас недоступна. Напишите менеджеру, и мы выставим счёт вручную.");
      return;
    }
    setIsRedirecting(true);
    setErrorMsg("");
    try {
      const redirectUrl = await onPayYookassa(orderId);
      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        setErrorMsg("ЮKassa не вернула ссылку на оплату. Попробуйте ещё раз чуть позже.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Не удалось подключиться к платёжному шлюзу.");
    } finally {
      setIsRedirecting(false);
    }
  };

  const payingOrder = payingOrderId ? orders.find(o => o.id === payingOrderId) : undefined;

  const PayButton = ({ order, compact = false }: { order: Order; compact?: boolean }) => {
    const state = getInvoiceState(order);
    if (state === "awaiting_approval") {
      return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs ${ui.soft} ${ui.muted}`}>
          <Clock size={13} /> {compact ? "Ждём разрешения" : "Менеджер должен разрешить оплату"}
        </span>
      );
    }
    if (state !== "unpaid") return null;
    return (
      <button
        id={`pay-order-btn-${order.id}`}
        onClick={() => setPayingOrderId(order.id)}
        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold transition cursor-pointer ${ui.primary}`}
      >
        <CreditCard size={13} /> Оплатить
      </button>
    );
  };

  const tabs: { id: TabId; label: string; count?: number; dot?: boolean }[] = [
    { id: "services", label: "Услуги", count: orders.length },
    { id: "invoices", label: "Счета", count: stats.toPayCount > 0 ? stats.toPayCount : undefined },
    { id: "notifications", label: "Уведомления", count: unreadCount > 0 ? unreadCount : undefined },
    { id: "help", label: "Помощь" },
  ];

  const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition cursor-pointer ${active ? ui.chipOn : ui.chipOff}`}
    >
      {children}
    </button>
  );

  return (
    <div className="py-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-sans" id="client-dashboard">

      {/* Шапка кабинета */}
      <div className={`border rounded-lg p-5 sm:p-6 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${ui.card}`} id="dashboard-header-widget">
        <div>
          <p className={`text-xs ${ui.faint}`}>Личный кабинет</p>
          <h2 className={`text-xl sm:text-2xl font-bold mt-0.5 ${ui.text}`}>Здравствуйте, {user.name}!</h2>
          <p className={`text-sm mt-1 ${ui.muted}`}>{user.email}</p>
        </div>
        <div className="flex gap-2 items-center">
          <button
            onClick={handleConnectTelegram}
            className="px-4 py-2.5 rounded-md transition cursor-pointer flex items-center gap-2 text-xs font-bold bg-[#0088cc] hover:bg-[#0077b3] text-white"
          >
            <Icon8 name="telegram-app" size={18} fallback={MessageCircle} />
            <span className="whitespace-nowrap">Уведомления в Telegram</span>
          </button>
          <button
            onClick={onRefreshData}
            className={`p-2.5 rounded-md border transition cursor-pointer ${ui.ghost}`}
            title="Обновить данные"
            aria-label="Обновить данные"
            id="refresh-dashboard-btn"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Сводка */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6" id="dashboard-stats">
        {[
          { icon: "briefcase", fallback: Briefcase, label: "Проектов в работе", value: String(stats.active) },
          { icon: "invoice", fallback: Receipt, label: "К оплате", value: formatRub(stats.toPay), hint: stats.toPayCount > 0 ? `счетов: ${stats.toPayCount}` : undefined },
          { icon: "checked", fallback: CheckCircle2, label: "Оплачено", value: formatRub(stats.paid) },
          { icon: "appointment-reminders", fallback: Bell, label: "Новых уведомлений", value: String(unreadCount) },
        ].map(tile => (
          <div key={tile.label} className={`border rounded-lg p-4 ${ui.card}`}>
            <div className="flex items-center gap-2 mb-3">
              <Icon8 name={tile.icon} size={24} fallback={tile.fallback} className={ui.muted} />
              <span className={`text-xs ${ui.muted}`}>{tile.label}</span>
            </div>
            <p className={`text-xl sm:text-2xl font-bold tabular-nums ${ui.text}`}>{tile.value}</p>
            {tile.hint && <p className={`text-xs mt-0.5 ${ui.faint}`}>{tile.hint}</p>}
          </div>
        ))}
      </div>

      {/* Вкладки */}
      <div className={`flex border-b mb-6 overflow-x-auto ${ui.divider}`} id="dashboard-tab-headers" role="tablist">
        {tabs.map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            id={`tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 sm:px-5 py-3 text-sm font-semibold transition border-b-2 -mb-px cursor-pointer whitespace-nowrap flex items-center gap-2 ${activeTab === tab.id ? ui.tabOn : ui.tabOff}`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={`min-w-5 px-1.5 py-0.5 rounded-full text-[10px] font-bold text-center ${
                tab.id === "notifications" || tab.id === "invoices"
                  ? "bg-red-500/90 text-white"
                  : dark ? "bg-[#25262c] text-neutral-300" : "bg-neutral-100 text-neutral-600"
              }`}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ───────────── УСЛУГИ ───────────── */}
      {activeTab === "services" && (
        <div className="space-y-4" id="dashboard-projects-list">
          {orders.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Chip active={serviceFilter === "all"} onClick={() => setServiceFilter("all")}>Все · {serviceCounts.all}</Chip>
              <Chip active={serviceFilter === "active"} onClick={() => setServiceFilter("active")}>В работе · {serviceCounts.active}</Chip>
              <Chip active={serviceFilter === "done"} onClick={() => setServiceFilter("done")}>Завершены · {serviceCounts.done}</Chip>
              {serviceCounts.cancelled > 0 && (
                <Chip active={serviceFilter === "cancelled"} onClick={() => setServiceFilter("cancelled")}>Отменены · {serviceCounts.cancelled}</Chip>
              )}
            </div>
          )}

          {orders.length === 0 ? (
            <div className={`text-center py-16 border rounded-lg ${ui.card}`} id="empty-dashboard">
              <Icon8 name="briefcase" size={48} fallback={Briefcase} className="mx-auto mb-3 opacity-80" />
              <p className={`text-sm font-semibold ${ui.text}`}>У вас пока нет заказов</p>
              <p className={`text-xs mt-1 ${ui.muted}`}>Выберите услугу в каталоге или воспользуйтесь калькулятором, чтобы запустить разработку.</p>
            </div>
          ) : visibleServices.length === 0 ? (
            <div className={`text-center py-12 border rounded-lg text-sm ${ui.card} ${ui.muted}`}>В этом разделе заказов нет.</div>
          ) : (
            visibleServices.map(order => {
              const meta = getStatusMeta(order.status);
              const progress = getOrderProgress(order);
              const invState = getInvoiceState(order);
              const invMeta = INVOICE_STATE_META[invState];
              const cancelled = order.status === "cancelled";
              const step = getStatusStep(order.status);

              return (
                <article key={order.id} id={`project-card-${order.id}`} className={`border rounded-lg ${ui.card}`}>
                  {/* верх: название и статус */}
                  <div className={`p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b ${ui.divider}`}>
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-md border flex items-center justify-center shrink-0 ${ui.soft}`}>
                        <Icon8 name={meta.icon} size={28} fallback={Briefcase} />
                      </div>
                      <div className="min-w-0">
                        <h3 className={`text-base sm:text-lg font-bold leading-snug ${ui.text}`}>{order.service_name}</h3>
                        <p className={`text-xs mt-0.5 ${ui.muted}`}>
                          Заказ {getInvoiceNumber(order.id)} · оформлен {formatDate(order.created_at)}
                          {order.updated_at && order.updated_at !== order.created_at && <> · обновлён {formatDate(order.updated_at)}</>}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <Badge tone={meta.tone} dark={dark} icon={meta.icon}>{meta.label}</Badge>
                      <Badge tone={invMeta.tone} dark={dark}>{invMeta.label}</Badge>
                    </div>
                  </div>

                  {/* середина: прогресс и этапы */}
                  <div className="p-5 sm:p-6 space-y-5">
                    {cancelled ? (
                      <div className={`flex items-start gap-3 p-4 rounded-md border ${toneClasses("danger", dark)}`}>
                        <Icon8 name="cancel" size={22} fallback={X} />
                        <p className="text-sm leading-relaxed">{meta.hint} Если это произошло по ошибке, напишите менеджеру, и мы вернём проект в работу.</p>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-end justify-between gap-4 mb-2">
                            <div>
                              <p className={`text-sm font-semibold ${ui.text}`}>
                                {step >= 0 ? `Этап ${step + 1} из ${STATUS_FLOW.length}: ${meta.label}` : meta.label}
                              </p>
                              <p className={`text-xs mt-0.5 ${ui.muted}`}>{meta.hint}</p>
                            </div>
                            <span className={`text-2xl font-bold tabular-nums ${ui.text}`}>{progress}%</span>
                          </div>
                          <ProgressBar value={progress} dark={dark} tone={meta.tone === "success" ? "success" : "info"} />
                        </div>
                        <StatusTimeline status={order.status} dark={dark} />
                      </>
                    )}

                    <div className={`rounded-md border p-4 ${ui.soft}`}>
                      <p className={`text-xs font-semibold mb-1 ${ui.muted}`}>Последнее сообщение от студии</p>
                      <p className={`text-sm leading-relaxed ${ui.text}`}>
                        {order.automated_report || "Заявка получена. Как только появятся новости по проекту, мы напишем здесь и пришлём уведомление."}
                      </p>
                    </div>
                  </div>

                  {/* низ: сумма и действия */}
                  <div className={`px-5 sm:px-6 py-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.divider}`}>
                    <div>
                      <p className={`text-xs ${ui.muted}`}>{invState === "paid" ? "Оплачено" : "Стоимость"}</p>
                      <p className={`text-lg font-bold tabular-nums ${ui.text}`}>{formatRub(order.price)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setViewingInvoiceOrderId(order.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md border text-xs font-bold transition cursor-pointer ${ui.ghost}`}
                      >
                        <FileText size={13} /> Счёт
                      </button>
                      <PayButton order={order} />
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ───────────── СЧЕТА ───────────── */}
      {activeTab === "invoices" && (
        <div className="space-y-4" id="dashboard-invoices-list">
          <div className="flex flex-wrap gap-2">
            <Chip active={invoiceFilter === "all"} onClick={() => setInvoiceFilter("all")}>Все · {invoiceCounts.all}</Chip>
            <Chip active={invoiceFilter === "to_pay"} onClick={() => setInvoiceFilter("to_pay")}>К оплате · {invoiceCounts.to_pay}</Chip>
            <Chip active={invoiceFilter === "paid"} onClick={() => setInvoiceFilter("paid")}>Оплачены · {invoiceCounts.paid}</Chip>
          </div>

          {visibleInvoices.length === 0 ? (
            <div className={`text-center py-14 border rounded-lg ${ui.card}`}>
              <Icon8 name="invoice" size={44} fallback={Receipt} className="mx-auto mb-3 opacity-80" />
              <p className={`text-sm ${ui.muted}`}>{orders.length === 0 ? "Счета появятся после оформления первого заказа." : "В этом разделе счетов нет."}</p>
            </div>
          ) : (
            <>
              {/* таблица для десктопа */}
              <div className={`hidden md:block border rounded-lg overflow-hidden ${ui.card}`}>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className={`text-xs ${ui.muted} border-b ${ui.divider} ${dark ? "bg-[#1e1f25]" : "bg-neutral-50"}`}>
                      <th className="py-3 px-5 font-semibold">Счёт</th>
                      <th className="py-3 px-5 font-semibold">Услуга</th>
                      <th className="py-3 px-5 font-semibold">Дата</th>
                      <th className="py-3 px-5 font-semibold text-right">Сумма</th>
                      <th className="py-3 px-5 font-semibold">Статус</th>
                      <th className="py-3 px-5 font-semibold text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${dark ? "divide-[#25262c]" : "divide-neutral-100"}`}>
                    {visibleInvoices.map(order => {
                      const state = getInvoiceState(order);
                      const invMeta = INVOICE_STATE_META[state];
                      return (
                        <tr key={order.id} className={`transition ${ui.rowHover}`}>
                          <td className={`py-4 px-5 font-mono text-xs font-semibold ${ui.text}`}>{getInvoiceNumber(order.id)}</td>
                          <td className={`py-4 px-5 ${ui.text}`}>
                            <p className="font-semibold leading-snug">{order.service_name}</p>
                            <p className={`text-xs mt-0.5 ${ui.muted}`}>{getStatusMeta(order.status).label}</p>
                          </td>
                          <td className={`py-4 px-5 whitespace-nowrap ${ui.muted}`}>{formatDate(order.created_at)}</td>
                          <td className={`py-4 px-5 text-right font-bold tabular-nums whitespace-nowrap ${ui.text}`}>{formatRub(order.price)}</td>
                          <td className="py-4 px-5"><Badge tone={invMeta.tone} dark={dark} icon={invMeta.icon}>{invMeta.label}</Badge></td>
                          <td className="py-4 px-5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setViewingInvoiceOrderId(order.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-bold transition cursor-pointer ${ui.ghost}`}
                                title="Открыть счёт, скачать PDF или распечатать"
                              >
                                <Icon8 name="pdf" size={16} fallback={FileText} /> Открыть
                              </button>
                              <PayButton order={order} compact />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* карточки для телефона */}
              <div className="md:hidden space-y-3">
                {visibleInvoices.map(order => {
                  const state = getInvoiceState(order);
                  const invMeta = INVOICE_STATE_META[state];
                  return (
                    <div key={order.id} className={`border rounded-lg p-4 ${ui.card}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`font-mono text-[11px] ${ui.muted}`}>{getInvoiceNumber(order.id)} · {formatDate(order.created_at)}</p>
                          <p className={`font-semibold mt-0.5 leading-snug ${ui.text}`}>{order.service_name}</p>
                        </div>
                        <p className={`font-bold tabular-nums whitespace-nowrap ${ui.text}`}>{formatRub(order.price)}</p>
                      </div>
                      <div className="mt-3"><Badge tone={invMeta.tone} dark={dark} icon={invMeta.icon}>{invMeta.label}</Badge></div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => setViewingInvoiceOrderId(order.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-bold transition cursor-pointer ${ui.ghost}`}
                        >
                          <Icon8 name="pdf" size={16} fallback={FileText} /> Открыть
                        </button>
                        <PayButton order={order} compact />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ───────────── УВЕДОМЛЕНИЯ ───────────── */}
      {activeTab === "notifications" && (
        <div className={`border rounded-lg ${ui.card}`} id="dashboard-notifications-list">
          <div className={`flex justify-between items-center px-5 py-4 border-b ${ui.divider}`}>
            <h3 className={`font-bold text-sm ${ui.text}`}>История уведомлений</h3>
            {notifications.length > 0 && unreadCount > 0 && (
              <button
                id="clear-all-notif-btn"
                onClick={onClearNotifications}
                className={`text-xs font-semibold transition cursor-pointer ${dark ? "text-sky-400 hover:text-sky-300" : "text-neutral-500 hover:text-neutral-900"}`}
              >
                Отметить все прочитанными
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="text-center py-14" id="empty-notif-box">
              <BellOff size={28} className={`mx-auto mb-2 ${ui.faint}`} />
              <p className={`text-sm ${ui.muted}`}>Уведомлений пока нет.</p>
            </div>
          ) : (
            <ul className={`divide-y ${dark ? "divide-[#25262c]" : "divide-neutral-100"}`}>
              {notifications.map(notif => (
                <li key={notif.id} id={`notif-item-${notif.id}`} className={`px-5 py-4 flex items-start gap-3 ${notif.read === 0 ? "" : "opacity-60"}`}>
                  <div className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 ${ui.soft}`}>
                    <Icon8 name="appointment-reminders" size={22} fallback={Bell} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className={`text-sm font-semibold ${ui.text}`}>
                        {notif.title}
                        {notif.read === 0 && <span className="ml-2 inline-block w-1.5 h-1.5 bg-red-500 rounded-full align-middle" />}
                      </h4>
                      <span className={`text-[11px] whitespace-nowrap ${ui.faint}`}>
                        {formatDateTime(notif.created_at)}
                      </span>
                    </div>
                    <p className={`text-sm mt-1 leading-relaxed ${ui.muted}`}>{notif.message}</p>
                    {notif.read === 0 && (
                      <button
                        id={`read-notif-btn-${notif.id}`}
                        onClick={() => onMarkNotificationRead(notif.id)}
                        className={`text-xs font-semibold mt-2 hover:underline cursor-pointer ${dark ? "text-sky-400" : "text-neutral-700"}`}
                      >
                        Отметить прочитанным
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ───────────── ПОМОЩЬ ───────────── */}
      {activeTab === "help" && (
        <div className="space-y-6" id="dashboard-help-section">
          <div>
            <h3 className={`text-lg font-bold ${ui.text}`}>Контакты и поддержка</h3>
            <p className={`text-sm mt-1 ${ui.muted}`}>Вопросы по заказам, счетам или доработкам — напишите нам любым удобным способом.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: "mail", fallback: Mail, title: "Электронная почта", value: "ceo@cryteam.ru", href: "mailto:ceo@cryteam.ru", cta: "Написать письмо", external: false },
              { icon: "telegram-app", fallback: Send, title: "Telegram-канал", value: "t.me/cryteamru", href: "https://t.me/cryteamru", cta: "Открыть канал", external: true },
              { icon: "online-support", fallback: ShieldCheck, title: "Менеджер", value: "@manager_cryteam", href: "https://t.me/manager_cryteam", cta: "Написать менеджеру", external: true },
            ].map(card => (
              <div key={card.title} className={`border rounded-lg p-5 ${ui.card}`}>
                <div className={`w-11 h-11 rounded-md border flex items-center justify-center mb-4 ${ui.soft}`}>
                  <Icon8 name={card.icon} size={28} fallback={card.fallback} />
                </div>
                <h4 className={`font-bold ${ui.text}`}>{card.title}</h4>
                <p className={`text-sm mt-0.5 mb-4 ${ui.muted}`}>{card.value}</p>
                <a
                  href={card.href}
                  {...(card.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className={`text-sm font-semibold inline-flex items-center gap-1 ${dark ? "text-sky-400 hover:text-sky-300" : "text-neutral-700 hover:text-black"}`}
                >
                  {card.cta} <ArrowRight size={14} />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ───────────── ОКНО ОПЛАТЫ ───────────── */}
      {payingOrder && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
          id="gateway-payment-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-modal-title"
          onClick={closePayModal}
        >
          <div className={`border rounded-lg max-w-md w-full p-6 shadow-2xl relative ${ui.card} ${ui.text}`} onClick={e => e.stopPropagation()}>
            <button
              onClick={closePayModal}
              className={`absolute top-3 right-3 p-1.5 rounded-md transition cursor-pointer ${ui.muted} ${ui.rowHover}`}
              id="close-payment-modal"
              aria-label="Закрыть"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className={`w-11 h-11 rounded-md border flex items-center justify-center ${ui.soft}`}>
                <Icon8 name="bank-card-back-side" size={28} fallback={CreditCard} />
              </div>
              <div>
                <h3 id="pay-modal-title" className="text-lg font-bold leading-tight">Оплата счёта</h3>
                <p className={`text-xs ${ui.muted}`}>{getInvoiceNumber(payingOrder.id)} · {payingOrder.service_name}</p>
              </div>
            </div>

            <div className={`rounded-md border p-4 mb-4 flex items-baseline justify-between ${ui.soft}`}>
              <span className={`text-sm ${ui.muted}`}>Сумма к оплате</span>
              <span className="text-2xl font-bold tabular-nums">{formatRub(payingOrder.price)}</span>
            </div>

            {errorMsg && (
              <div id="payment-error" className={`p-3 mb-4 border flex items-start gap-2 text-sm rounded-md ${toneClasses("danger", dark)}`}>
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <p className={`text-sm leading-relaxed mb-5 ${ui.muted}`}>
              Вы перейдёте на страницу оплаты ЮKassa. Можно оплатить банковской картой или через СБП. После оплаты статус счёта обновится автоматически.
            </p>

            <button
              type="button"
              id="redirect-pay-btn"
              disabled={isRedirecting}
              onClick={() => handleRedirectPayment(payingOrder.id)}
              className={`w-full py-3 font-bold rounded-md text-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 ${ui.primary}`}
            >
              {isRedirecting ? (
                <><RefreshCw size={14} className="animate-spin" /> Готовим оплату…</>
              ) : (
                <><ExternalLink size={14} /> Перейти к оплате</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ───────────── СЧЁТ (ДОКУМЕНТ) ───────────── */}
      <AnimatePresence>
        {viewingInvoiceOrderId && (
          <InvoiceModal
            isOpen={!!viewingInvoiceOrderId}
            onClose={() => setViewingInvoiceOrderId(null)}
            clientEmail={user.email}
            clientName={user.name}
            clientOrders={orders.filter(o => o.id === viewingInvoiceOrderId)}
            theme={theme}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
