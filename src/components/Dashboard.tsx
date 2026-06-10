import React, { useState, useEffect } from "react";
import { Order, Notification, User } from "../types";
import { 
  CreditCard, CreditCard as CardIcon, DollarSign, Bell, BellOff, CheckCircle2, 
  Hourglass, Hammer, TestTube, Trophy, XCircle, ChevronRight, RefreshCw, AlertCircle, Sparkles,
  ArrowRight, ShieldCheck, Laptop, Globe, Info, ExternalLink, FileText, MessageCircle
} from "lucide-react";
import InvoiceModal from "./InvoiceModal";
import { AnimatePresence } from "motion/react";

interface DashboardProps {
  user: User;
  orders: Order[];
  notifications: Notification[];
  onPayOrder: (id: number, cardDetails: { cardNumber: string; cardHolder: string; secureCode: string }) => Promise<void>;
  onPayYookassa?: (id: number) => Promise<string>;
  onConfirmYookassaSimulation?: (id: number) => Promise<void>;
  onMarkNotificationRead: (id: number) => Promise<void>;
  onClearNotifications: () => Promise<void>;
  onRefreshData: () => void;
  theme?: "light" | "cyber";
}

export default function Dashboard({
  user,
  orders,
  notifications,
  onPayOrder,
  onPayYookassa,
  onConfirmYookassaSimulation,
  onMarkNotificationRead,
  onClearNotifications,
  onRefreshData,
  theme = "light"
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<"projects" | "notifications" | "help">("projects");
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isSubmittingPay, setIsSubmittingPay] = useState<boolean>(false);
  const [isYookassaLoading, setIsYookassaLoading] = useState<boolean>(false);
  const [activeGateways, setActiveGateways] = useState<any[]>([]);
  const [loadingGateways, setLoadingGateways] = useState<boolean>(false);
  const [viewingInvoiceOrderId, setViewingInvoiceOrderId] = useState<number | null>(null);

  useEffect(() => {
    if (payingOrderId) {
      fetchActiveGateways();
    }
  }, [payingOrderId]);

  const fetchActiveGateways = async () => {
    setLoadingGateways(true);
    try {
      const res = await fetch("/api/payment-gateways");
      const data = await res.json();
      if (Array.isArray(data)) {
        setActiveGateways(data);
        if (data.length > 0 && !paymentMethod) {
          setPaymentMethod(data[0].provider);
        }
      }
    } catch (e) {
      console.error("Error loading active gateways:", e);
    } finally {
      setLoadingGateways(false);
    }
  };

  // Card payment form details
  const [cardNumber, setCardNumber] = useState<string>("");
  const [cardHolder, setCardHolder] = useState<string>("");
  const [cardExpiry, setCardExpiry] = useState<string>("");
  const [cardCvv, setCardCvv] = useState<string>("");

  // YooKassa Simulation States
  const [yookassaSimulationId, setYookassaSimulationId] = useState<number | null>(null);
  const [simulationError, setSimulationError] = useState<string>("");
  const [simulationSuccess, setSimulationSuccess] = useState<boolean>(false);
  const [simulationProcessing, setSimulationProcessing] = useState<boolean>(false);

  const isCyber = theme === "cyber";

  const handleConnectTelegram = async () => {
    try {
      const dbToken = localStorage.getItem("cryteam_token") || "";
      const res = await fetch("/api/user/telegram-link", {
        headers: { "x-auth-token": dbToken }
      });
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

  // Check URL parameters on mount to handle redirection results
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");
    const simulation = params.get("yookassa_simulation_pending");
    const err = params.get("error");

    if (simulation === "true" && orderId) {
      setYookassaSimulationId(Number(orderId));
      if (err) {
        setSimulationError(decodeURIComponent(err));
      }
      // Clear URL params to keep address clean without page reload
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const unreadNotificationsCount = notifications.filter(n => n.read === 0).length;

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 16) value = value.substring(0, 16);
    // Format as 4-4-4-4
    const matches = value.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || "";
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length > 0) {
      setCardNumber(parts.join(" "));
    } else {
      setCardNumber(value);
    }
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 4) value = value.substring(0, 4);
    if (value.length >= 2) {
      setCardExpiry(value.substring(0, 2) + "/" + value.substring(2));
    } else {
      setCardExpiry(value);
    }
  };

  const executePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingOrderId) return;

    if (cardNumber.replace(/\s/g, "").length !== 16) {
      setErrorMsg("Номер карты должен состоять из 16 цифр");
      return;
    }
    if (!cardExpiry.includes("/")) {
      setErrorMsg("Укажите срок действия карты в формате ММ/ГГ");
      return;
    }
    if (cardCvv.length !== 3) {
      setErrorMsg("Код безопасности CVV должен состоять из 3 цифр");
      return;
    }
    if (!cardHolder.trim()) {
      setErrorMsg("Укажите имя держателя карты на латинице");
      return;
    }

    setIsSubmittingPay(true);
    setErrorMsg("");

    try {
      await onPayOrder(payingOrderId, {
        cardNumber: cardNumber.replace(/\s/g, ""),
        cardHolder: cardHolder.trim(),
        secureCode: cardCvv
      });
      // Success! Close modal and reset state
      setPayingOrderId(null);
      setCardNumber("");
      setCardHolder("");
      setCardExpiry("");
      setCardCvv("");
    } catch (err: any) {
      setErrorMsg(err.message || "Ошибка при обработке платежа. Попробуйте еще раз.");
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleInitiateRedirectPayment = async (orderId: number, provider: string) => {
    if (provider === "yookassa") {
      if (!onPayYookassa) {
        window.location.href = `/cabinet?yookassa_simulation_pending=true&order_id=${orderId}`;
        return;
      }
      setIsYookassaLoading(true);
      setErrorMsg("");
      try {
        const redirectUrl = await onPayYookassa(orderId);
        if (redirectUrl) {
           window.location.href = redirectUrl;
        } else {
          setErrorMsg("Ошибка платежного шлюза. ЮKassa не вернула ссылку.");
        }
      } catch (err: any) {
        setErrorMsg(err.message || "Ошибка подключения к платежному шлюзу");
      } finally {
        setIsYookassaLoading(false);
      }
    } else {
      setErrorMsg(`Шлюз ${provider} временно в режиме технического обслуживания.`);
      setTimeout(() => setErrorMsg(""), 3000);
    }
  };

  const handleConfirmYookassaSimulation = async () => {
    if (!yookassaSimulationId) return;
    setSimulationProcessing(true);
    try {
      if (onConfirmYookassaSimulation) {
        await onConfirmYookassaSimulation(yookassaSimulationId);
      }
      setSimulationSuccess(true);
      // Wait 3 seconds and close simulation overlay
      setTimeout(() => {
        setYookassaSimulationId(null);
        setSimulationSuccess(false);
        setSimulationProcessing(false);
        onRefreshData();
      }, 3000);
    } catch (err: any) {
      alert(err.message || "Ошибка во время симуляции платежа");
      setSimulationProcessing(false);
    }
  };

  const getOrderStatusBadge = (status: Order["status"]) => {
    switch (status) {
      case "pending":
        return (
          <span className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border ${
            isCyber 
              ? "bg-[#33200F] text-amber-400 border-[#FFB020]/25" 
              : "bg-neutral-100 border-neutral-200 text-neutral-500"
          }`}>
            <Hourglass size={12} className="animate-pulse" /> На согласование
          </span>
        );
      case "in_progress":
        return (
          <span className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border ${
            isCyber 
              ? "bg-[#0C1938] text-sky-305 border-sky-500/30" 
              : "bg-[#EFEFEA] border-neutral-350 text-[#1A1A1A]"
          }`}>
            <Hammer size={12} /> В разработке
          </span>
        );
      case "accepted":
        return (
          <span className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border ${
            isCyber 
              ? "bg-[#092B3C] text-emerald-400 border-emerald-500/30 font-bold" 
              : "bg-neutral-50 border-neutral-250 text-neutral-600"
          }`}>
            <TestTube size={12} className="animate-pulse" /> Принят
          </span>
        );
      case "delivered":
        return (
          <span className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border font-bold ${
            isCyber 
              ? "bg-[#0A2F1D] text-emerald-300 border-emerald-500/30" 
              : "bg-neutral-100 border-neutral-200 text-neutral-800"
          }`}>
            <Trophy size={11} /> Передан клиенту
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-sans animate-fade-in" id="client-dashboard">
      
      {/* Header and User profile stat bar */}
      <div className={`border rounded-3xl p-6 sm:p-8 mb-8 flex flex-col md:flex-row items-center justify-between gap-6 transition ${
        isCyber 
          ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#152960]/80 text-white" 
          : "bg-white border-neutral-200 text-[#1A1A1A]"
      }`} id="dashboard-header-widget">
        <div>
          <span className="text-[10px] font-mono text-neutral-450 uppercase tracking-wider">Кабинет нашего клиента</span>
          <h2 className={`text-2xl sm:text-3xl font-serif italic mt-1 font-semibold ${isCyber ? "text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-200 to-sky-400" : "text-[#1A1A1A]"}`}>Здравствуйте, {user.name}!</h2>
          <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>Панель контроля заказов. Здесь вы можете видеть авто-отчеты по коду, осуществлять платежи и получать нотификации.</p>
        </div>

        <div className="flex gap-3 items-center self-stretch md:self-auto border-t border-neutral-100 md:border-0 pt-4 md:pt-0">
          <button
            onClick={handleConnectTelegram}
            className={`px-4 py-3 rounded-xl transition duration-200 cursor-pointer border flex items-center gap-2 text-xs font-bold ${
              isCyber 
                ? "bg-[#0A1A3A] hover:bg-[#0F244C] border-sky-800 text-sky-400" 
                : "bg-[#0088cc] hover:bg-[#0077b3] border-transparent text-white shadow-sm"
            }`}
          >
            <MessageCircle size={15} />
            <span className="whitespace-nowrap">Уведомления в TG</span>
          </button>
          
          <button
            onClick={onRefreshData}
            className={`p-3 rounded-xl transition duration-200 cursor-pointer border ${isCyber ? "bg-sky-600 border-transparent hover:bg-sky-500 text-white" : "bg-white hover:bg-neutral-50 border-neutral-250 text-neutral-600"}`}
            title="Обновить панель"
            id="refresh-dashboard-btn"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className={`flex border-b mb-8 ${isCyber ? "border-[#1C2C5E]" : "border-neutral-200"}`} id="dashboard-tab-headers">
        <button
          onClick={() => setActiveTab("projects")}
          id="tab-projects"
          className={`px-5 py-3 font-semibold text-xs uppercase sm:text-sm tracking-wider transition border-b-2 cursor-pointer ${
            activeTab === "projects"
              ? isCyber ? "border-sky-450 text-white" : "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-neutral-400 hover:text-sky-300"
          }`}
        >
          Проекты ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab("notifications")}
          id="tab-notifications"
          className={`px-5 py-3 font-semibold text-xs uppercase sm:text-sm tracking-wider transition border-b-2 cursor-pointer flex items-center gap-2 ${
            activeTab === "notifications"
              ? isCyber ? "border-sky-450 text-white" : "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-neutral-400 hover:text-sky-305"
          }`}
        >
          История уведомлений ({unreadNotificationsCount})
          {unreadNotificationsCount > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          )}
        </button>
        <button
          onClick={() => setActiveTab("help")}
          id="tab-help"
          className={`px-5 py-3 font-semibold text-xs uppercase sm:text-sm tracking-wider transition border-b-2 cursor-pointer ${
            activeTab === "help"
              ? isCyber ? "border-sky-450 text-white" : "border-[#1A1A1A] text-[#1A1A1A]"
              : "border-transparent text-neutral-400 hover:text-sky-300"
          }`}
        >
          Помощь
        </button>
      </div>

      {/* RENDER ACTIVE TAB */}
      {activeTab === "projects" && (
        <div className="space-y-6" id="dashboard-projects-list">
          {orders.length === 0 ? (
            <div className={`text-center py-16 border rounded-3xl ${isCyber ? "bg-[#050C22] border-[#1C2C5E]" : "bg-white border-neutral-200"}`} id="empty-dashboard">
              <p className={`text-sm ${isCyber ? "text-slate-350" : "text-neutral-500"}`}>У вас пока нет оформленных заказов.</p>
              <p className="text-neutral-450 text-xs mt-1">Оформите необходимую услугу в каталоге или воспользуйтесь калькулятором, чтобы запустить разработку.</p>
            </div>
          ) : (
            orders.map((order) => (
              <div 
                key={order.id} 
                id={`project-card-${order.id}`}
                className={`border rounded-3xl p-6 sm:p-8 transition ${
                  isCyber 
                    ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#152960]/80 text-white" 
                    : "bg-white border-neutral-200 text-[#1A1A1A]"
                }`}
              >
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-6">
                  <div>
                    <span className="text-[10px] font-mono text-neutral-450">ТИКЕТ № CRY-{order.id}00 // РЕЛИЗ: {new Date(order.created_at).toLocaleDateString("ru-RU")}</span>
                    <h3 className={`text-lg font-serif italic font-bold mt-0.5 ${isCyber ? "text-white" : "text-neutral-900"}`}>{order.service_name}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {getOrderStatusBadge(order.status)}
                    
                    {order.billing_status === "paid" ? (
                      <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${isCyber ? "bg-[#062130] border-sky-950 text-sky-400" : "bg-neutral-100 text-neutral-700 border-neutral-200"}`}>
                        Оплачено {order.price.toLocaleString("ru-RU")} ₽
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono border font-bold ${isCyber ? "bg-[#33200F] text-amber-400 border-amber-900/50" : "bg-[#FFFBF0] text-[#8A6D1C] border-[#F1E0B3]"}`}>
                        Счет: {order.price.toLocaleString("ru-RU")} ₽
                      </span>
                    )}

                    <button
                      onClick={() => setViewingInvoiceOrderId(order.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        isCyber 
                          ? "bg-[#091129] border-sky-800 text-white hover:border-sky-500 hover:bg-[#0c183a]" 
                          : "bg-white border-neutral-200 text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50"
                      }`}
                    >
                      <FileText size={12} /> Счет-фактура
                    </button>
                  </div>
                </div>

                {/* Automated Status Reporting Output */}
                <div className={`rounded-2xl p-4 border ${isCyber ? "bg-[#04091C] border-[#1C2C5E]" : "bg-neutral-50 border-neutral-150"} mb-6`}>
                  <span className={`text-[10px] uppercase font-mono tracking-wider flex items-center gap-1 mb-2 ${isCyber ? "text-slate-350" : "text-neutral-450"}`}>
                    <Sparkles size={11} className={isCyber ? "text-sky-450" : "text-[#1A1A1A]"} />
                    Авто-отчет по разработке (CRYTEAM Engine)
                  </span>
                  <p className={`text-xs leading-relaxed font-sans ${isCyber ? "text-slate-300" : "text-neutral-550"}`}>{order.automated_report || "Проектирование ТЗ инициализировано. Ожидайте автоматических обновлений и сборки."}</p>
                </div>

                {/* Payment button for unpaid orders */}
                {order.billing_status === "unpaid" && order.status !== "cancelled" && (
                  <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t ${isCyber ? "border-[#1C2C5E]/70" : "border-neutral-100"}`}>
                    <p className="text-xs text-neutral-400 sm:max-w-md">
                      Для запуска проектирования, выделения серверного пространства и начала разработки, пожалуйста, проведите плату услуги через наш защищенный шлюз.
                    </p>
                    <button
                      id={`pay-order-btn-${order.id}`}
                      onClick={() => setPayingOrderId(order.id)}
                      className={`w-full sm:w-auto px-5 py-2.5 font-bold rounded-xl text-xs transition duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                        isCyber 
                          ? "bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white shadow-[0_0_15px_rgba(56,189,248,0.3)] border border-sky-500/20" 
                          : "bg-[#1A1A1A] hover:bg-[#2A2A2A] text-white"
                      }`}
                    >
                      <CreditCard size={13} />
                      Оплатить через защищенный шлюз
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
      
      {activeTab === "notifications" && (
        <div className={`border rounded-3xl p-6 ${isCyber ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#152960]/80" : "bg-white border-neutral-200"}`} id="dashboard-notifications-list">
          <div className="flex justify-between items-center mb-6">
            <h3 className={`font-bold text-sm ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>История уведомлений</h3>
            {notifications.length > 0 && (
              <button
                id="clear-all-notif-btn"
                onClick={onClearNotifications}
                className={`text-xs font-bold transition cursor-pointer ${isCyber ? "text-sky-400 hover:text-sky-305" : "text-neutral-450 hover:text-[#1A1A1A]"}`}
              >
                Отметить все прочитанными
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="text-center py-12" id="empty-notif-box">
              <BellOff size={28} className="mx-auto text-neutral-300 mb-2" />
              <p className="text-neutral-400 text-xs">Уведомлений пока нет.</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 space-y-4">
              {notifications.map((notif) => (
                <div 
                  key={notif.id}
                  id={`notif-item-${notif.id}`} 
                  className={`pt-4 first:pt-0 flex items-start gap-4 ${notif.read === 0 ? "opacity-100" : "opacity-60"}`}
                >
                  <div className={`p-2 rounded-xl mt-0.5 ${
                    notif.read === 0 
                      ? isCyber 
                        ? "bg-[#1C2C5E] text-sky-400 border border-sky-500/20" 
                        : "bg-neutral-100 text-[#1A1A1A]" 
                      : isCyber 
                        ? "bg-[#030614] text-slate-500" 
                        : "bg-neutral-50 text-neutral-400"
                  }`}>
                    <Bell size={15} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className={`font-sans font-bold text-sm ${isCyber ? "text-white" : "text-neutral-805"}`}>
                        {notif.title}
                        {notif.read === 0 && (
                          <span className="ml-2 inline-block w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                        )}
                      </h4>
                      <span className="text-[10px] font-mono text-neutral-400">
                        {new Date(notif.created_at).toLocaleTimeString("ru-RU")}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 leading-relaxed font-sans ${isCyber ? "text-slate-350" : "text-neutral-550"}`}>{notif.message}</p>
                    {notif.read === 0 && (
                      <button
                        id={`read-notif-btn-${notif.id}`}
                        onClick={() => onMarkNotificationRead(notif.id)}
                        className={`text-[10px] font-mono hover:underline mt-2 cursor-pointer block ${isCyber ? "text-sky-450" : "text-[#1A1A1A]"}`}
                      >
                        Отметить как прочитано
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "help" && (
        <div className={`border rounded-3xl p-6 sm:p-8 space-y-8 animate-fade-in ${
          isCyber 
            ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#152960]/80 text-white" 
            : "bg-white border-neutral-200 text-[#1A1A1A]"
        }`} id="dashboard-help-section">
          
          <div>
            <h3 className={`text-xl font-bold font-sans tracking-tight mb-2 ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>
              Контакты и поддержка
            </h3>
            <p className={`text-sm ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>
              Если у вас возникли вопросы по заказам или нужна техническая помощь, свяжитесь с нами удобным способом.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className={`p-6 rounded-2xl border transition group ${
              isCyber ? "bg-[#040816] border-[#1C2C5E] hover:border-sky-500" : "bg-neutral-50 border-neutral-200 hover:border-neutral-400"
            }`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                isCyber ? "bg-[#0A122E] text-sky-400" : "bg-white text-neutral-800 shadow-sm"
              }`}>
                <Globe size={24} />
              </div>
              <h4 className={`font-bold mb-1 ${isCyber ? "text-white" : "text-neutral-900"}`}>Email для связи</h4>
              <p className={`text-xs mb-4 ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>ceo@cryteam.ru</p>
              <a href="mailto:ceo@cryteam.ru" className={`text-sm font-semibold flex items-center gap-1 ${
                isCyber ? "text-sky-400 hover:text-sky-300" : "text-neutral-600 hover:text-black"
              }`}>
                Написать письмо <ArrowRight size={14} />
              </a>
            </div>

            <div className={`p-6 rounded-2xl border transition group ${
              isCyber ? "bg-[#040816] border-[#1C2C5E] hover:border-sky-500" : "bg-neutral-50 border-neutral-200 hover:border-neutral-400"
            }`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                isCyber ? "bg-[#0A122E] text-sky-400" : "bg-white text-neutral-800 shadow-sm"
              }`}>
                <Laptop size={24} />
              </div>
              <h4 className={`font-bold mb-1 ${isCyber ? "text-white" : "text-neutral-900"}`}>Telegram Канал</h4>
              <p className={`text-xs mb-4 ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>t.me/cryteamru</p>
              <a href="https://t.me/cryteamru" target="_blank" rel="noopener noreferrer" className={`text-sm font-semibold flex items-center gap-1 ${
                isCyber ? "text-sky-400 hover:text-sky-300" : "text-neutral-600 hover:text-black"
              }`}>
                Перейти в канал <ArrowRight size={14} />
              </a>
            </div>

            <div className={`p-6 rounded-2xl border transition group ${
              isCyber ? "bg-[#040816] border-[#1C2C5E] hover:border-sky-500" : "bg-neutral-50 border-neutral-200 hover:border-neutral-400"
            }`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                isCyber ? "bg-[#0A122E] text-sky-400" : "bg-white text-neutral-800 shadow-sm"
              }`}>
                <ShieldCheck size={24} />
              </div>
              <h4 className={`font-bold mb-1 ${isCyber ? "text-white" : "text-neutral-900"}`}>Поддержка</h4>
              <p className={`text-xs mb-4 ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>@manager_cryteam</p>
              <a href="https://t.me/manager_cryteam" target="_blank" rel="noopener noreferrer" className={`text-sm font-semibold flex items-center gap-1 ${
                isCyber ? "text-sky-400 hover:text-sky-300" : "text-neutral-600 hover:text-black"
              }`}>
                Написать менеджеру <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* VISUAL PAYMENT GATEWAY MODAL (SANDBOX INTEGRATED SECURITY SHIELD) */}
      {payingOrderId && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="gateway-payment-modal">
          <div className={`border rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative animate-fade-in ${
            isCyber 
               ? "bg-[#060D25] border-[#1C2C5E]/90 text-white" 
               : "bg-white border-neutral-200 text-neutral-800"
          }`}>
            <button
              onClick={() => {
                setPayingOrderId(null);
                setErrorMsg("");
              }}
              className="absolute top-4 right-4 text-neutral-400 hover:text-red-500 font-bold text-xl p-1.5 cursor-pointer transition"
              id="close-payment-modal"
            >
              ×
            </button>

            {/* Brand Certification Header */}
            <div className={`flex items-center justify-between mb-5 border-b pb-4 ${isCyber ? "border-[#152458]" : "border-neutral-100"}`}>
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-emerald-500 w-5 h-5" />
                <span className={`text-xs font-mono uppercase font-bold tracking-wider ${isCyber ? "text-sky-400" : "text-neutral-700"}`}>
                  Защищенный шлюз CRYPAY
                </span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400 opacity-80">TLS 1.3 // PCI DSS v4.0</span>
            </div>

            <h3 className="text-xl font-bold font-sans tracking-tight mb-1">Оплата счета через ЮKassa</h3>
            <p className={`text-xs mb-6 ${isCyber ? "text-slate-400" : "text-neutral-500"}`}>
              Сумма к оплате: <strong className="text-base font-mono text-sky-500 font-black">{(orders.find(o => o.id === payingOrderId)?.price ?? 0).toLocaleString("ru-RU")} ₽</strong>
            </p>

            {errorMsg && (
              <div id="payment-error" className={`p-3 mb-4 border flex items-center gap-2 text-xs rounded-xl animate-fade-in ${isCyber ? "bg-red-950/20 border-red-900/50 text-red-400" : "bg-red-50 border-red-200 text-red-700"}`}>
                <AlertCircle size={14} className="text-red-500 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-5 animate-fade-in" id="yookassa-payment-form">
              <div className={`p-5 rounded-2xl border ${isCyber ? "bg-sky-500/5 border-sky-500/20" : "bg-sky-50 border-sky-100"}`}>
                <p className={`leading-relaxed text-[11px] font-medium ${isCyber ? "text-sky-300" : "text-sky-700"}`}>
                  Вы будете перенаправлены на защищенный банковский шлюз ЮKassa. Мы принимаем любые банковские карты РФ, СБП и электронные деньги.
                </p>
              </div>

              <button
                type="button"
                id="redirect-pay-btn"
                disabled={isYookassaLoading}
                onClick={() => payingOrderId && handleInitiateRedirectPayment(payingOrderId, "yookassa")}
                className="w-full py-4 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-xs sm:text-sm transition duration-150 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(14,165,233,0.3)]"
              >
                {isYookassaLoading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    Подготовка шлюза...
                  </>
                ) : (
                  <>
                    <ExternalLink size={14} />
                    Перейти к оплате счета
                  </>
                )}
              </button>
            </div>

            <div className="flex justify-center gap-4 mt-5 text-[9px] border-t border-neutral-100 pt-3 font-mono text-neutral-400">
              <span>PCI DSS Secure compliant</span>
              <span>MIR / VISA / UNIONPAY</span>
              <span>• Провайдер: ЮKassa</span>
            </div>
          </div>
        </div>
      )}

      {/* YOOKASSA OFFICIAL HIGH-FIDELITY SANDBOX INTUITIVE TERMINAL OVERLAY */}
      {yookassaSimulationId && (
        <div className="fixed inset-0 bg-[#f4f6f8] z-50 flex items-center justify-center overflow-y-auto p-4 md:p-8" id="yookassa-sandbox-terminal-overlay">
          <div className="max-w-md w-full bg-white rounded-xl shadow-xl border border-neutral-200 overflow-hidden font-sans relative animate-fade-in">
            {/* Top Yellow Bar of YooKassa Simulator */}
            <div className="bg-[#ffdb4d] py-2.5 px-4 flex items-center justify-between text-xs font-semibold text-[#3b3a30] border-b border-[#e6c545]">
              <span className="flex items-center gap-1.5 uppercase font-mono tracking-wider text-[10px]">
                <Info size={13} className="text-neutral-800" />
                Тестовая среда эквайринга ЮKassa
              </span>
              <span className="font-mono text-[10px] bg-white/40 px-1.5 py-0.5 rounded">Заказ №{yookassaSimulationId}</span>
            </div>

            {/* Logo and Security lock */}
            <div className="p-6 border-b border-neutral-100 bg-[#fbfcfd] flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-sans font-extrabold select-none">
                <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center text-xs font-serif italic">ю</div>
                <span className="tracking-tight text-sm font-black text-black">Ю<span className="font-normal text-gray-500">Kassa</span></span>
              </div>
              <span className="text-[10px] bg-sky-50 text-sky-750 px-2.5 py-1 rounded-full font-bold flex items-center gap-1 border border-sky-100">
                <ShieldCheck size={11} className="text-sky-600" />
                Secure Checkout
              </span>
            </div>

            {/* Invoice Summary */}
            <div className="p-6 space-y-5">
              <div className="text-center space-y-1">
                <span className="text-[10px] text-neutral-400 block uppercase font-mono tracking-wider">Сумма к оплате</span>
                <span className="text-3xl font-black text-neutral-900 font-mono tracking-tight">
                  {(orders.find(o => o.id === yookassaSimulationId)?.price ?? 0).toLocaleString("ru-RU")}
                  <span className="text-lg font-normal text-neutral-400 ml-1">₽</span>
                </span>
              </div>

              <div className="rounded-lg bg-neutral-50 border border-neutral-150 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Получатель:</span>
                  <span className="font-bold text-neutral-700">CRYTEAM Веб-студия</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Описание платежа:</span>
                  <span className="font-bold text-neutral-700 truncate max-w-[200px]">
                    {(orders.find(o => o.id === yookassaSimulationId)?.service_name ?? "Разработка ИТ-системы")}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-neutral-200 pt-2.5 mt-2">
                  <span className="text-neutral-400">Провайдер эквайринга:</span>
                  <span className="font-mono text-neutral-500 font-semibold text-[11px]">ООО «НКО "ЮМани"»</span>
                </div>
              </div>

              {simulationError && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-neutral-600 space-y-1">
                  <p className="font-bold text-blue-700">Тикет платежной сессии:</p>
                  <p className="text-[11px] leading-relaxed italic">
                    Платеж переведен в защищенный режим обработки CRYPAY (Sandbox). Проверьте корректность данных и подтвердите списание.
                  </p>
                </div>
              )}

              {simulationSuccess ? (
                <div className="p-6 text-center space-y-4 animate-fade-in" id="yookassa-simulation-success">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                    <CheckCircle2 size={32} />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-lg font-bold text-neutral-805">Оплата успешно подтверждена!</h4>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      Транзакция авторизована. Ваш проект передан в производство CRYTEAM. Чек ФНС отправлен на вашу почту.
                    </p>
                  </div>
                  <div className="animate-pulse text-[10px] font-mono text-emerald-600 font-semibold">
                    Возврат в личный кабинет через 3 секунды...
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    disabled={simulationProcessing}
                    onClick={() => handleConfirmYookassaSimulation()}
                    className="w-full py-4 bg-[#ffdb4d] hover:bg-[#ffe366] text-[#3b3a30] font-bold rounded-xl text-xs sm:text-sm transition duration-150 cursor-pointer flex items-center justify-center gap-2 border border-[#d9ba36] shadow-xs uppercase tracking-wide font-sans"
                  >
                    {simulationProcessing ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Авторизация транзакции...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={15} />
                        Подтвердить платеж (Демо-Режим)
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setYookassaSimulationId(null);
                      setSimulationSuccess(false);
                      setSimulationProcessing(false);
                    }}
                    className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-500 rounded-lg text-xs font-semibold transition cursor-pointer text-center"
                  >
                    Отменить и вернуться в кабинет
                  </button>
                </div>
              )}
            </div>

            {/* Footer lock logos */}
            <div className="bg-neutral-50 p-4 border-t border-neutral-150 text-center text-[10px] text-neutral-405 font-mono tracking-tight">
              Лицензия ЦБ РФ № 3510-К // ЮKassa © ООО «НКО "ЮМани"»
            </div>
          </div>
        </div>
      )}
      {/* INVOICE MODAL */}
      <AnimatePresence>
        {viewingInvoiceOrderId && (
          <InvoiceModal
            isOpen={!!viewingInvoiceOrderId}
            onClose={() => setViewingInvoiceOrderId(null)}
            clientEmail={user.email}
            clientOrders={orders.filter(o => o.id === viewingInvoiceOrderId)}
            theme={theme}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
