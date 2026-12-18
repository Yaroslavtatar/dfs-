import React, { useState, useEffect } from "react";
import { Order, Service, PortfolioProject, User } from "../types";
import { 
  RefreshCw, Edit3, Trash2, Plus, CheckCircle, Database, Radio,
  Send, ShieldCheck, Key, Copy, Check, Users, CreditCard, Bell, Sparkles, FileText, ChevronDown, Settings, Download, Upload
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import InvoiceModal from "./InvoiceModal";

interface AdminPanelProps {
  user: User;
  orders: Order[];
  services: Service[];
  portfolioProjects: PortfolioProject[];
  onUpdateOrderStatus: (id: number, details: { status: Order["status"]; progress: number; custom_report?: string; price?: number; billing_status?: Order["billing_status"], requires_payment_approval?: number, is_payment_approved?: number }) => Promise<void>;
  onAddService: (newService: Omit<Service, "id">) => Promise<void>;
  onEditService: (id: number, updatedService: Omit<Service, "id">) => Promise<void>;
  onDeleteService: (id: number) => Promise<void>;
  theme?: "light" | "cyber";
}

export default function AdminPanel({
  user,
  orders,
  services,
  portfolioProjects,
  onUpdateOrderStatus,
  onAddService,
  onEditService,
  onDeleteService,
  theme = "light"
}: AdminPanelProps) {
  const isCyber = theme === "cyber";
  const [activeTab, setActiveTab] = useState<"projects" | "services" | "accounts" | "gateways" | "settings">("projects");
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);

  // Core settings state
  const [settings, setSettings] = useState<Record<string, any>>({
    telegram_enabled: false,
    telegram_bot_token: "",
    telegram_chat_id: "",
    telegram_api_base: "https://api.telegram.org",
    yoomoney_wallet: "",
    yoomoney_secret: "",
    yoomoney_enabled: false,
    studio_name: "CRYTEAM",
    studio_address: "г. Москва, ул. Примерная, д. 1",
    studio_email: "info@cryteam.ru",
    studio_phone: "+7 (495) 000-00-00",
  });

  const [usersList, setUsersList] = useState<any[]>([]);
  const [loadingSettings, setLoadingSettings] = useState<boolean>(false);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  
  const [testSentMessage, setTestSentMessage] = useState<string>("");
  const [testSentError, setTestSentError] = useState<string>("");
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  // New Account Generation states
  const [newAccName, setNewAccName] = useState<string>("");
  const [newAccEmail, setNewAccEmail] = useState<string>("");
  const [newAccPassword, setNewAccPassword] = useState<string>("");
  const [newAccRole, setNewAccRole] = useState<"client" | "admin">("client");
  const [newAccError, setNewAccError] = useState<string>("");
  const [newAccSuccess, setNewAccSuccess] = useState<any | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);

  // CRM status state
  const [crmActive, setCrmActive] = useState<boolean>(false);
  const [crmLogs, setCrmLogs] = useState<string[]>([
    "Система CRM ожидает активации...",
    "Внешний экспорт ожидает настройки ключей авторизации"
  ]);

  // Project updating state
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState<Order["status"]>("pending");
  const [editProgress, setEditProgress] = useState<number>(0);
  const [editReport, setEditReport] = useState<string>("");
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editBillingStatus, setEditBillingStatus] = useState<Order["billing_status"]>("unpaid");
  const [editRequiresApproval, setEditRequiresApproval] = useState<boolean>(false);
  const [editIsApproved, setEditIsApproved] = useState<boolean>(false);
  const [isUpdatingOrder, setIsUpdatingOrder] = useState<boolean>(false);

  // New Service inputs state
  const [newServiceName, setNewServiceName] = useState<string>("");
  const [newServiceDesc, setNewServiceDesc] = useState<string>("");
  const [newServicePrice, setNewServicePrice] = useState<number>(10000);
  const [newServicePriceType, setNewServicePriceType] = useState<"price" | "budget">("budget");
  const [newServiceCat, setNewServiceCat] = useState<string>("Разработка");
  const [newServiceDays, setNewServiceDays] = useState<number>(7);
  const [showAddServiceForm, setShowAddServiceForm] = useState<boolean>(false);

  // Edit Service inputs state
  const [editServiceName, setEditServiceName] = useState<string>("");
  const [editServiceDesc, setEditServiceDesc] = useState<string>("");
  const [editServicePrice, setEditServicePrice] = useState<number>(10000);
  const [editServicePriceType, setEditServicePriceType] = useState<"price" | "budget">("budget");
  const [editServiceCat, setEditServiceCat] = useState<string>("Разработка");
  const [editServiceDays, setEditServiceDays] = useState<number>(7);

  const [serviceError, setServiceError] = useState<string>("");
  const [gateways, setGateways] = useState<any[]>([]);
  const [loadingGateways, setLoadingGateways] = useState<boolean>(false);

  useEffect(() => {
    if (activeTab === "gateways") {
      fetchGateways();
    }
  }, [activeTab]);

  const fetchGateways = async () => {
    setLoadingGateways(true);
    const crytoken = localStorage.getItem("cryteam_token");
    try {
      const res = await fetch("/api/admin/payment-gateways", {
        headers: { "x-auth-token": crytoken || "" }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setGateways(data);
      }
    } catch (e) {
      console.error("Error loading gateways:", e);
    } finally {
      setLoadingGateways(false);
    }
  };

  const handleUpdateGateway = async (id: string, updates: any) => {
    const crytoken = localStorage.getItem("cryteam_token");
    try {
      const res = await fetch(`/api/admin/payment-gateways/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": crytoken || ""
        },
        body: JSON.stringify(updates)
      });
      
      if (res.ok) {
        fetchGateways();
      }
    } catch (e) {
      console.error("Error updating gateway:", e);
      alert("Ошибка обновления шлюза");
    }
  };

  const token = localStorage.getItem("cryteam_token");

  // Load registered options and settings from API
  const loadSettings = async () => {
    try {
      setLoadingSettings(true);
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (e) {
      console.error("Failed loading settings from backend", e);
    } finally {
      setLoadingSettings(false);
    }
  };

  const loadUsers = async () => {
    try {
      setLoadingUsers(true);
      const res = await fetch("/api/admin/users", {
        headers: { "x-auth-token": token || "" }
      });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (e) {
      console.error("Failed loading users from backend", e);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadSettings();
    if (token) {
      loadUsers();
    }
  }, [activeTab]);

  // Generate 12 characters complex password
  const generateSecurePassword = () => {
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lowercase = "abcdefghijklmnopqrstuvwxyz";
    const numbers = "0123456789";
    const symbols = "!@#$%^&*()_+-=";
    const all = uppercase + lowercase + numbers + symbols;
    
    let pwd = "";
    // Ensure at least one of each type
    pwd += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
    pwd += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
    pwd += numbers.charAt(Math.floor(Math.random() * numbers.length));
    pwd += symbols.charAt(Math.floor(Math.random() * symbols.length));
    
    for (let i = 0; i < 8; i++) {
      pwd += all.charAt(Math.floor(Math.random() * all.length));
    }
    
    // Shuffle password chars
    pwd = pwd.split("").sort(() => 0.5 - Math.random()).join("");
    setNewAccPassword(pwd);
  };

  const copyPasswordToClipboard = (passwordToCopy: string) => {
    navigator.clipboard.writeText(passwordToCopy);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleExportData = async () => {
    try {
      const res = await fetch("/api/admin/export", {
        headers: { "x-auth-token": token || "" }
      });
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `cryteam-export-${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        alert("Ошибка экспорта");
      }
    } catch (e) {
      alert("Сетевая ошибка при экспорте");
    }
  };

  const handleImportData = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (!payload.settings && !payload.users) {
        alert("Неверный формат файла.");
        return;
      }

      if (window.confirm("Вы уверены, что хотите импортировать данные? Это может перезаписать текущие настройки.")) {
        const res = await fetch("/api/admin/import", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-auth-token": token || ""
          },
          body: JSON.stringify(payload)
        });
        
        if (res.ok) {
          alert("Данные успешно импортированы! Страница будет перезагружена.");
          window.location.reload();
        } else {
          alert("Ошибка при импорте");
        }
      }
    } catch (err) {
      console.error(err);
      alert("Ошибка чтения или импорта файла.");
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim() || !newAccEmail.trim() || !newAccPassword) {
      setNewAccError("Заполните все поля, включая имя, email и пароль!");
      return;
    }
    setNewAccError("");
    setNewAccSuccess(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token || ""
        },
        body: JSON.stringify({
          email: newAccEmail.trim(),
          name: newAccName.trim(),
          password: newAccPassword,
          role: newAccRole
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setNewAccError(data.error || "Ошибка создания аккаунта");
      } else {
        setNewAccSuccess({
          email: newAccEmail.trim(),
          name: newAccName.trim(),
          password: newAccPassword,
          role: newAccRole
        });
        setNewAccName("");
        setNewAccEmail("");
        setNewAccPassword("");
        loadUsers();
      }
    } catch (err) {
      setNewAccError("Сбой при подключении к серверу.");
    }
  };

  const handleDeleteUser = async (id: number) => {
    if (!window.confirm("Вы уверены, что хотите безвозвратно удалить эту учетную запись? Все её сессии будут сброшены.")) return;
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "DELETE",
        headers: { "x-auth-token": token || "" }
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Не удалось удалить учетную запись");
      } else {
        loadUsers();
      }
    } catch (e) {
      alert("Сбой соединения с сервером.");
    }
  };

  const saveAllSettings = async (updatedKeys: Record<string, any>) => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token || ""
        },
        body: JSON.stringify(updatedKeys)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSettings(data.settings);
      } else {
        alert("Не удалось сохранить настройки.");
      }
    } catch (err) {
      console.error(err);
      alert("Не удалось сохранить изменения.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestSentMessage("");
    setTestSentError("");
    try {
      const res = await fetch("/api/telegram/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token || ""
        },
        body: JSON.stringify({
          bot_token: settings.telegram_bot_token,
          chat_id: settings.telegram_chat_id
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestSentMessage(data.message || "Тестовое уведомление успешно отправлено в ваш чат/канал!");
      } else {
        setTestSentError(data.error || "Ошибка API Telegram");
      }
    } catch (e: any) {
      setTestSentError(`Ошибка соединения: ${e.message}`);
    }
  };

  const handleToggleCrm = () => {
    const nextState = !crmActive;
    setCrmActive(nextState);
    if (nextState) {
      setCrmLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Попытка синхронизации с внешней CRM...`,
        `[${new Date().toLocaleTimeString()}] Интеграция с amoCRM приостановлена для проверки конфигураций.`,
        `[${new Date().toLocaleTimeString()}] Подключите API ключи в панели настроек для активации.`,
        ...prev
      ]);
    } else {
      setCrmLogs(prev => [
        `[${new Date().toLocaleTimeString()}] CRM модуль деактивирован.`,
        ...prev
      ]);
    }
  };

  const handleOpenOrderEditor = (order: Order) => {
    setSelectedOrderId(order.id);
    setEditStatus(order.status);
    setEditProgress(order.progress);
    setEditReport(order.automated_report || "");
    setEditPrice(order.price);
    setEditBillingStatus(order.billing_status);
    setEditRequiresApproval(order.requires_payment_approval === 1);
    setEditIsApproved(order.is_payment_approved === 1);
  };

  const submitOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedOrderId === null) return;

    setIsUpdatingOrder(true);
    try {
      await onUpdateOrderStatus(selectedOrderId, {
        status: editStatus,
        progress: Number(editProgress),
        custom_report: editReport,
        price: Number(editPrice),
        billing_status: editBillingStatus,
        requires_payment_approval: editRequiresApproval ? 1 : 0,
        is_payment_approved: editIsApproved ? 1 : 0
      });
      setSelectedOrderId(null);
    } catch (err) {
      alert("Ошибка обновления заказа!");
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  const createService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName || !newServiceDesc || newServicePrice <= 0 || newServiceDays <= 0) {
      setServiceError("Заполните все поля корректными данными!");
      return;
    }

    setServiceError("");
    try {
      await onAddService({
        name: newServiceName,
        description: newServiceDesc,
        price: Number(newServicePrice),
        price_type: newServicePriceType,
        category: newServiceCat,
        delivery_days: Number(newServiceDays)
      });
      setNewServiceName("");
      setNewServiceDesc("");
      setShowAddServiceForm(false);
    } catch (err) {
      setServiceError("Не удалось создать услугу.");
    }
  };

  const saveEditedService = async (id: number) => {
    if (!editServiceName || !editServiceDesc || editServicePrice <= 0 || editServiceDays <= 0) {
      setServiceError("Некорректные данные!");
      return;
    }

    try {
      await onEditService(id, {
        name: editServiceName,
        description: editServiceDesc,
        price: Number(editServicePrice),
        price_type: editServicePriceType,
        category: editServiceCat,
        delivery_days: Number(editServiceDays)
      });
      setEditingServiceId(null);
    } catch (err) {
      alert("Ошибка обновления услуги");
    }
  };

  const startEditingService = (service: Service) => {
    setEditingServiceId(service.id);
    setEditServiceName(service.name);
    setEditServiceDesc(service.description);
    setEditServicePrice(service.price);
    setEditServicePriceType(service.price_type || "budget");
    setEditServiceCat(service.category);
    setEditServiceDays(service.delivery_days);
  };

  const [clientStatusFilter, setClientStatusFilter] = useState<string>("all");
  const [expandedClients, setExpandedClients] = useState<Record<string, boolean>>({});
  const [viewingInvoiceClient, setViewingInvoiceClient] = useState<{ email: string; orders: Order[] } | null>(null);

  const toggleClientExpanded = (email: string) => {
    setExpandedClients(prev => ({ ...prev, [email]: !prev[email] }));
  };

  const clientsMap = orders.reduce((acc, order) => {
    if (!acc[order.client_email]) {
      acc[order.client_email] = [];
    }
    acc[order.client_email].push(order);
    return acc;
  }, {} as Record<string, Order[]>);

  const filteredClientEmails = Object.entries(clientsMap).filter(([email, clientOrders]) => {
    if (clientStatusFilter === "all") return true;
    return clientOrders.some(o => o.status === clientStatusFilter);
  }).map(([email]) => email);

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-sans" id="admin-dashboard">
      {/* Title block */}
      <div className={`border rounded-3xl p-6 sm:p-8 mb-8 flex flex-col md:flex-row items-center justify-between gap-6 transition-all ${
        isCyber 
          ? "bg-gradient-to-b from-[#091129] to-[#04091A] border-[#1C2C5E]/90 text-white shadow-[0_0_20px_rgba(30,58,138,0.15)]" 
          : "bg-white border-neutral-200 text-[#1A1A1A]"
      }`}>
        <div>
          <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Управление процессами</span>
          <h2 className={`text-2xl sm:text-3xl font-serif italic mt-1 font-semibold ${isCyber ? "text-white" : "text-neutral-900"}`}>CRYTEAM Панель Администратора</h2>
          <p className={`text-xs sm:text-sm mt-1 ${isCyber ? "text-slate-350" : "text-neutral-500"}`}>Управление релизами, корректировка каталога услуг и внутренняя CRM-консоль.</p>
        </div>
      </div>

      {/* Admin tabs switcher */}
      <div className={`flex flex-wrap border-b mb-8 ${isCyber ? "border-[#1C2C5E]/80" : "border-neutral-200"}`} id="admin-tabs">
        <button
          onClick={() => setActiveTab("projects")}
          id="admin-tab-projects"
          className={`px-5 py-3 font-semibold text-xs sm:text-sm uppercase tracking-wider transition border-b-2 cursor-pointer ${
            activeTab === "projects"
              ? isCyber 
                ? "border-sky-450 text-sky-400 font-bold"
                : "border-[#1A1A1A] text-[#1A1A1A]"
              : isCyber 
                ? "border-transparent text-slate-500 hover:text-slate-300"
                : "border-transparent text-neutral-400 hover:text-[#1A1A1A]"
          }`}
        >
          Заказы Клиентов ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab("services")}
          id="admin-tab-services"
          className={`px-5 py-3 font-semibold text-xs sm:text-sm uppercase tracking-wider transition border-b-2 cursor-pointer ${
            activeTab === "services"
              ? isCyber 
                ? "border-sky-450 text-sky-400 font-bold"
                : "border-[#1A1A1A] text-[#1A1A1A]"
              : isCyber 
                ? "border-transparent text-slate-500 hover:text-slate-300"
                : "border-transparent text-neutral-400 hover:text-[#1A1A1A]"
          }`}
        >
          Управление услугами ({services.length})
        </button>
        <button
          onClick={() => setActiveTab("accounts")}
          id="admin-tab-accounts"
          className={`px-5 py-3 font-semibold text-xs sm:text-sm uppercase tracking-wider transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
            activeTab === "accounts"
              ? isCyber 
                ? "border-sky-450 text-sky-400 font-bold"
                : "border-[#1A1A1A] text-[#1A1A1A]"
              : isCyber 
                ? "border-transparent text-slate-500 hover:text-slate-300"
                : "border-transparent text-neutral-400 hover:text-[#1A1A1A]"
          }`}
        >
          <Users size={13} /> Аккаунты
        </button>
        <button
          onClick={() => setActiveTab("gateways")}
          id="admin-tab-gateways"
          className={`px-5 py-3 font-semibold text-xs sm:text-sm uppercase tracking-wider transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
            activeTab === "gateways"
              ? isCyber 
                ? "border-sky-450 text-sky-400 font-bold"
                : "border-[#1A1A1A] text-[#1A1A1A]"
              : isCyber 
                ? "border-transparent text-slate-500 hover:text-slate-300"
                : "border-transparent text-neutral-400 hover:text-[#1A1A1A]"
          }`}
        >
          <CreditCard size={13} /> Эквайринг ЮKassa
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          id="admin-tab-settings"
          className={`px-5 py-3 font-semibold text-xs sm:text-sm uppercase tracking-wider transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
            activeTab === "settings"
              ? isCyber 
                ? "border-sky-450 text-sky-400 font-bold"
                : "border-[#1A1A1A] text-[#1A1A1A]"
              : isCyber 
                ? "border-transparent text-slate-500 hover:text-slate-300"
                : "border-transparent text-neutral-400 hover:text-[#1A1A1A]"
          }`}
        >
          <Database size={13} /> Инфраструктура и Настройки
        </button>
      </div>

      {/* 1. PROJECTS LIST TAB */}
      {activeTab === "projects" && (
        <div className="space-y-6" id="admin-projects-panel">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
            <h3 className={`font-bold font-sans text-lg ${isCyber ? "text-white" : "text-neutral-900"}`}>Сайты клиентов</h3>
            <select
              value={clientStatusFilter}
              onChange={(e) => setClientStatusFilter(e.target.value)}
              className={`p-2.5 text-xs rounded-xl outline-none border cursor-pointer font-bold ${
                isCyber ? "bg-[#060F25] border-[#1C2C5E] text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
              }`}
            >
              <option value="all">Все клиенты</option>
              <option value="pending">На согласовании</option>
              <option value="accepted">Принят в работу</option>
              <option value="in_progress">В разработке</option>
              <option value="testing">Тестирование</option>
              <option value="completed">Завершён</option>
              <option value="delivered">Передан клиенту</option>
              <option value="cancelled">Отменён</option>
            </select>
          </div>

          {filteredClientEmails.length === 0 ? (
            <div className={`p-12 text-center rounded-2xl border ${isCyber ? "bg-[#040817] border-[#1C2C5E]/50 text-slate-400" : "bg-neutral-50 border-neutral-200 text-neutral-500"}`}>
              Клиентов с заказами не найдено
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredClientEmails.map((email) => (
                <div 
                  key={email} 
                  className={`border rounded-3xl p-6 sm:p-8 transition-all flex flex-col justify-between ${
                    isCyber 
                      ? "bg-gradient-to-b from-[#091129]/95 to-[#050a1b]/95 border-[#152960]/80 text-white" 
                      : "bg-white border-neutral-200 text-[#1A1A1A]"
                  }`}
                >
                  <div 
                    onClick={() => toggleClientExpanded(email)}
                    className="mb-6 pb-6 border-b border-neutral-100 flex items-center justify-between cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex shrink-0 items-center justify-center font-bold text-lg border ${
                        isCyber ? "bg-[#061B30] border-[#1A3163] text-sky-400 group-hover:bg-[#0a2342] transition-colors" : "bg-neutral-100 border-neutral-200 text-neutral-600 group-hover:bg-neutral-200 transition-colors"
                      }`}>
                        {email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className={`text-base font-bold font-sans tracking-tight mb-1 ${isCyber ? "text-white" : "text-neutral-900"}`}>{email}</h4>
                        <p className={`text-xs font-mono ${isCyber ? "text-sky-400" : "text-slate-500"}`}>Сайтов в разработке: {clientsMap[email].length}</p>
                      </div>
                    </div>
                    <div className={`${isCyber ? "text-slate-400" : "text-neutral-500"} transition-transform duration-300 ${expandedClients[email] ? "rotate-180" : ""}`}>
                      <ChevronDown size={20} />
                    </div>
                  </div>

                  <AnimatePresence>
                    {expandedClients[email] && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="space-y-4 overflow-hidden"
                      >
                        <div className="flex justify-between items-center mb-2 px-1">
                           <span className={`text-[10px] font-mono uppercase tracking-widest ${isCyber ? "text-sky-500" : "text-neutral-400"}`}>Активные сборки</span>
                           <button
                             onClick={(e) => { e.stopPropagation(); setViewingInvoiceClient({ email, orders: clientsMap[email] }); }}
                             className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition duration-200 cursor-pointer ${
                               isCyber 
                                 ? "bg-sky-950/20 border-sky-800/40 text-sky-400 hover:bg-sky-900/40" 
                                 : "bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50 hover:border-neutral-300 shadow-sm"
                             }`}
                           >
                             <FileText size={14} /> Счет-фактура (PDF)
                           </button>
                        </div>

                        {clientsMap[email].map(order => (
                          <div key={order.id} className={`p-4 rounded-xl border ${isCyber ? "bg-[#04091C] border-[#1C2C5E]/60 text-white" : "bg-neutral-50 border-neutral-150 text-neutral-800"}`}>
                             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                               <div>
                                 <span className="font-mono text-[10px] text-sky-500 font-bold tracking-wider">ЗАКАЗ #{order.id}</span>
                                 <h5 className="font-bold text-sm tracking-tight mt-0.5">{order.service_name}</h5>
                               </div>
                               <div className="flex gap-2 items-center flex-wrap">
                                 <span className={`px-2 py-1 rounded-lg text-[10px] font-mono tracking-wider font-bold border ${
                                   order.status === "delivered" 
                                     ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                     : order.status === "accepted"
                                       ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                       : order.status === "in_progress"
                                         ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                                         : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                 }`}>
                                   {order.status === "delivered" ? "Передан" : order.status === "accepted" ? "Принят" : order.status === "in_progress" ? "В разработке" : "На согласование"}
                                 </span>
                                 <button
                                   onClick={(e) => { e.stopPropagation(); setViewingInvoiceClient({ email, orders: [order] }); }}
                                   className={`px-3 py-1 text-xs font-bold rounded-lg transition border cursor-pointer flex items-center gap-1.5 ${
                                     isCyber 
                                       ? "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white" 
                                       : "bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50 hover:text-black"
                                   }`}
                                 >
                                   <FileText size={12} /> Счет
                                 </button>
                                 <button
                                   onClick={(e) => { e.stopPropagation(); handleOpenOrderEditor(order); }}
                                   className={`px-3 py-1 text-xs font-bold rounded-lg transition border cursor-pointer ${
                                     isCyber 
                                       ? "bg-sky-950/40 border-sky-800 text-sky-400 hover:bg-sky-900/60" 
                                       : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100 hover:border-neutral-300"
                                   }`}
                                 >
                                   Изменить
                                 </button>
                               </div>
                             </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          )}

          {/* Edit status modal inline dropdown dialog */}
          {selectedOrderId !== null && (
            <div className={`p-6 border rounded-2xl ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-350" : "bg-neutral-50 border-neutral-250 text-neutral-700"
            }`}>
              <h4 className="font-bold text-sm mb-4 font-sans">Редактирование заказа #{selectedOrderId}</h4>
              <form onSubmit={submitOrderUpdate} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1 font-mono">Статус:</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as Order["status"])}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-neutral-900"
                      }`}
                    >
                      <option value="pending">На согласование</option>
                      <option value="in_progress">В разработке</option>
                      <option value="testing">Тестирование</option>
                      <option value="completed">Завершен</option>
                      <option value="delivered">Передан клиенту</option>
                      <option value="cancelled">Отменен</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1 font-mono">Стоимость (₽):</label>
                    <input
                      type="number"
                      value={editPrice}
                      onChange={(e) => setEditPrice(Number(e.target.value))}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-neutral-900"
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1 font-mono">Статус оплаты:</label>
                    <select
                      value={editBillingStatus}
                      onChange={(e) => setEditBillingStatus(e.target.value as Order["billing_status"])}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-neutral-900"
                      }`}
                    >
                      <option value="unpaid">Не оплачено</option>
                      <option value="paid">Оплачено (Вручную)</option>
                    </select>

                    <label className="flex items-center gap-2 text-xs mb-2 cursor-pointer mt-4">
                      <input 
                        type="checkbox" 
                        checked={editRequiresApproval} 
                        onChange={(e) => setEditRequiresApproval(e.target.checked)}
                        className="rounded"
                      />
                      <span className={isCyber ? "text-slate-300" : "text-neutral-700"}>Блокировка онлайн-оплаты</span>
                    </label>

                    {editRequiresApproval && (
                       <label className="flex items-center gap-2 text-xs text-amber-500 cursor-pointer mt-2">
                         <input 
                           type="checkbox" 
                           checked={editIsApproved} 
                           onChange={(e) => setEditIsApproved(e.target.checked)}
                           className="rounded text-amber-500 focus:ring-amber-500"
                         />
                         <span>Разрешить проведение оплаты</span>
                       </label>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1 font-mono">Прогресс (%):</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={editProgress}
                      onChange={(e) => setEditProgress(Number(e.target.value))}
                      className="w-full mt-2"
                    />
                    <div className="text-[10px] text-right font-mono text-sky-500">{editProgress}%</div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-1 font-mono">Отчет для клиента:</label>
                  <textarea
                    rows={2}
                    value={editReport}
                    onChange={(e) => setEditReport(e.target.value)}
                    placeholder="Описание текущего этапа..."
                    className={`w-full p-3 text-xs rounded-xl outline-none border resize-none ${
                      isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-neutral-900"
                    }`}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(null)}
                    className={`px-4 py-2 text-xs rounded-xl border transition ${
                      isCyber ? "border-transparent text-slate-400 hover:bg-slate-800" : "border-neutral-200 hover:bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdatingOrder}
                    className="bg-sky-600 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-sky-500 transition"
                  >
                    {isUpdatingOrder ? "Сохраняем..." : "Применить изменения"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 2. SERVICES CATALOG TAB */}
      {activeTab === "services" && (
        <div className="space-y-6" id="admin-services-panel">
          <div className="flex justify-between items-center">
            <h3 className={`font-sans font-bold text-base ${isCyber ? "text-white" : "text-[#1A1A1A]"}`}>Каталог услуг студии</h3>
            <button
              onClick={() => setShowAddServiceForm(!showAddServiceForm)}
              id="admin-add-service-btn"
              className="bg-sky-600 text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-sky-500 transition flex items-center gap-1.5"
            >
              <Plus size={13} /> {showAddServiceForm ? "Свернуть форму" : "Добавить новую услугу"}
            </button>
          </div>

          {/* New service creation form */}
          {showAddServiceForm && (
            <div className={`p-5 sm:p-6 border rounded-2xl ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-300" : "bg-neutral-50 border-neutral-220 text-neutral-700"
            }`} id="add-service-form">
              <h4 className="font-bold text-xs uppercase tracking-wider mb-4 font-mono">Добавить новую услугу в розничный прайс</h4>
              {serviceError && <div className="text-red-400 text-xs font-mono mb-3">{serviceError}</div>}
              
              <form onSubmit={createService} className="space-y-4 font-sans">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Название услуги:</label>
                    <input
                      type="text"
                      value={newServiceName}
                      onChange={(e) => setNewServiceName(e.target.value)}
                      placeholder="Например: Разработка сложного Телеграм-Бота"
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Категория:</label>
                    <select
                      value={newServiceCat}
                      onChange={(e) => setNewServiceCat(e.target.value)}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    >
                      <option value="Разработка">Разработка</option>
                      <option value="Поддержка">Поддержка</option>
                      <option value="Маркетинг">Маркетинг</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Тип цены:</label>
                    <select
                      value={newServicePriceType}
                      onChange={(e) => setNewServicePriceType(e.target.value as "price" | "budget")}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    >
                      <option value="price">Цена</option>
                      <option value="budget">Приблизительный бюджет</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Цена (в рублях):</label>
                    <input
                      type="number"
                      value={newServicePrice}
                      onChange={(e) => setNewServicePrice(Number(e.target.value))}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Срок сдачи (дней):</label>
                    <input
                      type="number"
                      value={newServiceDays}
                      onChange={(e) => setNewServiceDays(Number(e.target.value))}
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Отказоустойчивое описание услуги:</label>
                  <textarea
                    rows={2}
                    value={newServiceDesc}
                    onChange={(e) => setNewServiceDesc(e.target.value)}
                    placeholder="Подробно распишите, что входит в указанную стоимость..."
                    className={`w-full p-3 text-xs rounded-xl outline-none border resize-none ${
                      isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                    }`}
                  />
                </div>

                <button
                  type="submit"
                  className="bg-sky-600 text-white px-5 py-2.5 rounded-xl text-xs font-semibold hover:bg-sky-505 transition"
                >
                  Разместить в портфеле каталога
                </button>
              </form>
            </div>
          )}

          {/* Clean Desktop Services listing table */}
          <div className="bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden">
            <table className="w-full border-collapse text-left text-slate-300">
              <thead className="bg-slate-900 text-slate-400 text-[10px] font-mono border-b border-slate-800">
                <tr>
                  <th className="p-4 uppercase">Услуга</th>
                  <th className="p-4 uppercase">Категория</th>
                  <th className="p-4 uppercase">Цена (РФ)</th>
                  <th className="p-4 uppercase">Срок (дней)</th>
                  <th className="p-4 uppercase text-right">Настройки</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {services.map((service) => (
                  <tr key={service.id} className="hover:bg-slate-900/40">
                    <td className="p-4 max-w-sm">
                      {editingServiceId === service.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editServiceName}
                            onChange={(e) => setEditServiceName(e.target.value)}
                            className="bg-slate-900 text-white border border-slate-850 p-1 rounded font-sans w-full"
                          />
                          <textarea
                            value={editServiceDesc}
                            onChange={(e) => setEditServiceDesc(e.target.value)}
                            rows={2}
                            className="bg-slate-900 text-slate-300 border border-slate-850 p-1 rounded font-sans w-full resize-none text-[11px]"
                          />
                        </div>
                      ) : (
                        <div>
                          <strong className="text-white text-sm font-sans">{service.name}</strong>
                          <p className="text-[10px] text-slate-500 leading-normal line-clamp-2 mt-0.5">{service.description}</p>
                        </div>
                      )}
                    </td>

                    <td className="p-4 font-mono">
                      {editingServiceId === service.id ? (
                        <select
                          value={editServiceCat}
                          onChange={(e) => setEditServiceCat(e.target.value)}
                          className="bg-slate-900 text-white border border-slate-850 p-1 rounded"
                        >
                          <option value="Разработка">Разработка</option>
                          <option value="Поддержка">Поддержка</option>
                          <option value="Маркетинг">Маркетинг</option>
                        </select>
                      ) : (
                        <span className="bg-slate-900 border border-slate-850 px-2 py-0.5 rounded text-[10px] text-slate-400 uppercase">
                          {service.category}
                        </span>
                      )}
                    </td>

                    <td className="p-4 font-mono font-bold text-white">
                      {editingServiceId === service.id ? (
                        <div className="space-y-2">
                          <select
                            value={editServicePriceType}
                            onChange={(e) => setEditServicePriceType(e.target.value as "price" | "budget")}
                            className="bg-slate-900 text-white border border-slate-850 p-1 rounded font-sans w-full text-xs"
                          >
                            <option value="price">Цена</option>
                            <option value="budget">Бюджет</option>
                          </select>
                          <input
                            type="number"
                            value={editServicePrice}
                            onChange={(e) => setEditServicePrice(Number(e.target.value))}
                            className="bg-slate-900 text-white border border-slate-850 p-1 rounded w-full"
                          />
                        </div>
                      ) : (
                        <span>{service.price.toLocaleString("ru-RU")} ₽</span>
                      )}
                    </td>

                    <td className="p-4 font-mono">
                      {editingServiceId === service.id ? (
                        <input
                          type="number"
                          value={editServiceDays}
                          onChange={(e) => setEditServiceDays(Number(e.target.value))}
                          className="bg-slate-900 text-white border border-slate-850 p-1 rounded w-16"
                        />
                      ) : (
                        <span>{service.delivery_days}</span>
                      )}
                    </td>

                    <td className="p-4 text-right">
                      {editingServiceId === service.id ? (
                        <div className="flex gap-2 justify-end">
                          <button
                            id={`cancel-edit-service-${service.id}`}
                            onClick={() => setEditingServiceId(null)}
                            className="bg-slate-900 border border-slate-800 px-2 py-1 rounded text-red-400 hover:bg-slate-800"
                          >
                            ×
                          </button>
                          <button
                            id={`save-edit-service-${service.id}`}
                            onClick={() => saveEditedService(service.id)}
                            className="bg-emerald-950 text-emerald-400 border border-emerald-900 px-2.5 py-1 rounded hover:bg-emerald-900"
                          >
                            ок
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2 justify-end">
                          <button
                            id={`edit-service-btn-${service.id}`}
                            onClick={() => startEditingService(service)}
                            className="p-1 hover:bg-slate-900 text-slate-400 hover:text-white rounded transition"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            id={`delete-service-btn-${service.id}`}
                            onClick={() => onDeleteService(service.id)}
                            className="p-1 hover:bg-red-950/20 text-slate-400 hover:text-red-400 rounded transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2.5 ACCOUNTS TAB */}
      {activeTab === "accounts" && (
        <div className="space-y-6" id="admin-accounts-panel animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create Account Form Column */}
            <div className={`p-6 border rounded-2xl lg:col-span-1 transition-all ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-350" : "bg-white border-neutral-200 text-neutral-700"
            }`}>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-sky-400 animate-pulse" />
                <h3 className={`font-sans font-bold text-base ${isCyber ? "text-white" : "text-neutral-900"}`}>Новый аккаунт</h3>
              </div>
              <p className="text-xs text-neutral-500 mb-4 leading-normal font-sans">
                Создание учётных записей клиентов со встроенной автоматической генерацией надёжных паролей в одно нажатие.
              </p>

              {newAccError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono rounded-xl mb-3">
                  {newAccError}
                </div>
              )}

              {newAccSuccess && (
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl mb-4 space-y-2">
                  <div className="font-bold flex items-center gap-1 font-sans">
                    <CheckCircle size={14} /> Учётная запись создана!
                  </div>
                  <p className="text-[11px] leading-relaxed font-sans">Вы можете скопировать данные для отправки пользователю:</p>
                  <div className="bg-slate-950 p-2.5 rounded border border-emerald-500/25 font-mono text-[10px] space-y-1 text-slate-300 relative select-all">
                    <p><b>CRYTEAM Личный Кабинет</b></p>
                    <p>Логин: {newAccSuccess.email}</p>
                    <p>Пароль: <span className="text-white font-bold">{newAccSuccess.password}</span></p>
                    <p>Роль: {newAccSuccess.role === "admin" ? "Администратор" : "Клиент"}</p>
                    <button
                      onClick={() => copyPasswordToClipboard(`Логин: ${newAccSuccess.email}\nПароль: ${newAccSuccess.password}`)}
                      className="absolute top-2 right-2 text-sky-400 hover:text-white transition cursor-pointer"
                      title="Скопировать всё"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateAccount} className="space-y-4">
                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">ФИО / Имя пользователя:</label>
                  <input
                    type="text"
                    required
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    placeholder="Например: Иван Иванов"
                    className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                      isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Электронная почта (Логин):</label>
                  <input
                    type="email"
                    required
                    value={newAccEmail}
                    onChange={(e) => setNewAccEmail(e.target.value)}
                    placeholder="client@mail.ru"
                    className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                      isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Права доступа (Роль):</label>
                  <select
                    value={newAccRole}
                    onChange={(e) => setNewAccRole(e.target.value as any)}
                    className={`w-full p-2.5 text-xs rounded-xl outline-none border ${
                      isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                    }`}
                  >
                    <option value="client">Клиент (Личный кабинет покупателя)</option>
                    <option value="admin">Администратор (Панель управления)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Генерация надежного пароля:</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      readOnly
                      value={newAccPassword}
                      placeholder="Нажмите 'Сгенерировать'"
                      className={`w-full p-2.5 text-xs rounded-xl outline-none font-mono border ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={generateSecurePassword}
                      className="bg-sky-600 hover:bg-sky-500 text-white px-3.5 rounded-xl text-xs font-semibold select-none flex items-center justify-center gap-1 shadow-sm transition cursor-pointer"
                    >
                      <Key size={13} />
                    </button>
                  </div>
                  {newAccPassword && (
                    <button
                      type="button"
                      onClick={() => copyPasswordToClipboard(newAccPassword)}
                      className="mt-1.5 flex items-center gap-1.5 text-[11px] text-sky-400 hover:text-white transition cursor-pointer"
                    >
                      {copiedSuccess ? (
                        <>
                          <Check size={12} className="text-emerald-400" />
                          <span className="text-emerald-400 font-bold font-sans">Пароль скопирован!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span className="font-sans">Скопировать сгенерированный пароль</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-sky-600 text-white py-2.5 rounded-xl text-xs font-semibold hover:bg-sky-500 transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Plus size={14} /> Создать аккаунт
                </button>
              </form>
            </div>

            {/* List Registered Users Column */}
            <div className={`p-6 border rounded-2xl lg:col-span-2 transition-all ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-350" : "bg-white border-neutral-200 text-neutral-700"
            }`}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h3 className={`font-sans font-bold text-base mb-1 ${isCyber ? "text-white" : "text-neutral-900"}`}>Зарегистрированные аккаунты</h3>
                  <p className="text-xs text-neutral-500 font-sans">
                    Список пользователей системы CRYTEAM.
                  </p>
                </div>

                </div>

              {loadingUsers ? (
                <div className="py-12 text-center text-xs font-mono text-sky-400 animate-pulse">
                  Синхронизация с базой данных SQLite...
                </div>
              ) : usersList.length === 0 ? (
                <div className="py-12 text-center text-neutral-500 text-xs font-mono">
                  Пользователи отсутствуют.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-900">
                  <table className="w-full text-left text-xs font-mono divide-y divide-slate-800">
                    <thead className="bg-[#030614] text-slate-400 text-[10px] uppercase border-b border-slate-800">
                      <tr>
                        <th className="p-3">Email / Логин</th>
                        <th className="p-3">Имя пользователя</th>
                        <th className="p-3">Статус</th>
                        <th className="p-3 text-right">Управление</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900 text-slate-300">
                      {usersList.map((usr) => (
                        <tr key={usr.id} className="hover:bg-slate-900/20 transition">
                          <td className="p-3 font-semibold text-white">{usr.email}</td>
                          <td className="p-3 text-slate-400 font-sans">{usr.name}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-bold ${
                              usr.role === "admin" 
                                ? "bg-red-500/10 text-red-400 border border-red-500/20" 
                                : "bg-sky-500/10 text-sky-450 border border-sky-500/20"
                            }`}>
                              {usr.role === "admin" ? "Админ" : "Клиент"}
                            </span>
                          </td>
                          <td className="p-3 text-right flex items-center justify-end gap-2">
                            {usr.email !== "admin@cryteam.ru" && (
                              <button
                                onClick={async () => {
                                  try {
                                    const res = await fetch(`/api/admin/orders/${usr.id}`);
                                    const orders = await res.json();
                                    setViewingInvoiceClient({ email: usr.email, orders });
                                  } catch (e) {
                                    alert("Ошибка при загрузке заказов клиента");
                                  }
                                }}
                                className="p-1 text-sky-500 hover:bg-sky-500/10 rounded transition cursor-pointer"
                                title="Счет-фактура клиента"
                              >
                                <FileText size={13} />
                              </button>
                            )}
                            {usr.email === "admin@cryteam.ru" ? (
                              <span className="text-[10px] text-slate-600 italic font-sans pr-2">Core Admin</span>
                            ) : (
                              <button
                                onClick={() => handleDeleteUser(usr.id)}
                                className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-955/20 rounded transition cursor-pointer"
                                title="Удалить аккаунт"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2.6 GATEWAYS & NOTIFICATIONS CONFIG TAB */}
      {activeTab === "gateways" && (
        <div className="space-y-6" id="admin-gateways-panel animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Telegram Setup */}
            <div className={`p-6 border rounded-2xl transition-all ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-350" : "bg-white border-neutral-200 text-neutral-700"
            }`}>
              <div className="flex items-center gap-2 mb-4">
                <Bell size={18} className="text-sky-450" />
                <h3 className={`font-sans font-bold text-base ${isCyber ? "text-white" : "text-neutral-900"}`}>Телеграм-Уведомления</h3>
              </div>
              <p className="text-xs text-neutral-500 mb-6 leading-normal font-sans">
                Мгновенное информирование администраторов о новых заказах, платежах и обновлении статусов проектов в реальном времени.
              </p>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/65 border border-slate-900">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">Статус уведомлений:</span>
                    <p className="text-[10px] text-neutral-500 font-sans">Автоматическая отправка сообщений в Телеграм</p>
                  </div>
                  <button
                    onClick={() => saveAllSettings({ telegram_enabled: !settings.telegram_enabled })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all cursor-pointer ${
                      settings.telegram_enabled ? "bg-[#10b981] shadow-[0_0_8px_rgba(16,185,129,0.3)]" : "bg-slate-800"
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-all ${
                      settings.telegram_enabled ? "translate-x-6" : "translate-x-1"
                    }`} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Токен Telegram-Бота:</label>
                    <input
                      type="password"
                      value={settings.telegram_bot_token || ""}
                      onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
                      placeholder="5593810293:AAEy... (получите у @BotFather)"
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border font-mono ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">ID Чата / Канала администратора:</label>
                    <input
                      type="text"
                      value={settings.telegram_chat_id || ""}
                      onChange={(e) => setSettings({ ...settings, telegram_chat_id: e.target.value })}
                      placeholder="-1001859302948 или 6948204"
                      className={`w-full p-2.5 text-xs rounded-xl outline-none border font-mono ${
                        isCyber ? "bg-[#030614] border-sky-850 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
                      }`}
                    />
                  </div>

                  <div className="flex gap-2 justify-end pt-2">
                    <button
                      onClick={handleTestTelegram}
                      disabled={!settings.telegram_bot_token || !settings.telegram_chat_id}
                      className="bg-slate-900 border border-slate-800 text-slate-450 hover:text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send size={12} /> Проверить связь
                    </button>
                    <button
                      type="button"
                      onClick={() => saveAllSettings({
                        telegram_bot_token: settings.telegram_bot_token,
                        telegram_chat_id: settings.telegram_chat_id
                      })}
                      className="bg-sky-600 hover:bg-sky-500 text-white px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Сохранить ключи ТГ
                    </button>
                  </div>

                  {testSentMessage && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl font-mono mt-2">
                      {testSentMessage}
                    </div>
                  )}

                  {testSentError && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl font-mono mt-2">
                      {testSentError}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Payment Gateways Setup */}
            <div className={`p-6 border rounded-2xl transition-all ${
              isCyber ? "bg-[#060F25] border-sky-900/40 text-slate-350" : "bg-white border-neutral-200 text-neutral-700"
            }`}>
              <div className="flex items-center gap-2 mb-4">
                <CreditCard size={18} className="text-sky-450" />
                <h3 className={`font-sans font-bold text-base ${isCyber ? "text-white" : "text-neutral-900"}`}>Платежные шлюзы</h3>
              </div>
              <p className="text-xs text-neutral-500 mb-6 leading-normal font-sans">
                Управление методами оплаты. Вы можете включать/выключать шлюзы и настраивать API-ключи.
              </p>

              {loadingGateways ? (
                <div className="flex justify-center py-10">
                   <RefreshCw className="animate-spin text-sky-500" size={24} />
                </div>
              ) : (
                <div className="space-y-6">
                  {gateways.length === 0 && (
                    <div className="text-center py-10 border border-dashed border-neutral-300 rounded-2xl text-xs text-neutral-500">
                      Конфигурация ЮKassa не найдена в базе данных. Пожалуйста, обратитесь к системному администратору.
                    </div>
                  )}
                  {gateways.map((gw) => (
                    <div key={gw.id} className={`p-4 rounded-2xl border transition-all ${
                      isCyber ? "bg-[#030614]/40 border-slate-900" : "bg-neutral-50 border-neutral-200"
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${isCyber ? "bg-slate-900" : "bg-white border border-neutral-200"}`}>
                             <CreditCard size={16} className="text-sky-500" />
                          </div>
                          <div>
                            <span className={`text-xs font-bold font-mono uppercase tracking-widest ${isCyber ? "text-white" : "text-neutral-900"}`}>
                              {gw.name}
                            </span>
                            <p className="text-[10px] text-neutral-500">{gw.description}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleUpdateGateway(gw.id, { ...gw, is_enabled: !gw.is_enabled })}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-all cursor-pointer ${
                            gw.is_enabled ? "bg-[#10b981]" : "bg-slate-800"
                          }`}
                        >
                          <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-all ${
                            gw.is_enabled ? "translate-x-4.5" : "translate-x-1"
                          }`} />
                        </button>
                      </div>

                      {gw.is_enabled && (gw.provider === 'yookassa' || gw.provider === 'robokassa' || gw.provider === 'crypto') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                          <div>
                            <label className="block text-[9px] uppercase font-mono text-neutral-500 mb-1">Shop ID (ЮKassa):</label>
                            <input
                              type="text"
                              value={gw.merchant_id || ""}
                              onChange={(e) => {
                                const newGws = gateways.map(g => g.id === gw.id ? { ...g, merchant_id: e.target.value } : g);
                                setGateways(newGws);
                              }}
                              placeholder="503948"
                              className={`w-full p-2 text-[11px] rounded-lg border font-mono ${
                                isCyber ? "bg-[#030614] border-slate-800 text-white" : "bg-white border-neutral-200 text-neutral-900"
                              }`}
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] uppercase font-mono text-neutral-500 mb-1">Секретный ключ (Secret Key):</label>
                            <input
                              type="password"
                              value={gw.api_key || ""}
                              onChange={(e) => {
                                const newGws = gateways.map(g => g.id === gw.id ? { ...g, api_key: e.target.value } : g);
                                setGateways(newGws);
                              }}
                              placeholder="test_A72Dl..."
                              className={`w-full p-2 text-[11px] rounded-lg border font-mono ${
                                isCyber ? "bg-[#030614] border-slate-800 text-white" : "bg-white border-neutral-200 text-neutral-900"
                              }`}
                            />
                          </div>
                          <div className="sm:col-span-2 flex justify-end">
                            <button
                              onClick={() => handleUpdateGateway(gw.id, gw)}
                              className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-[10px] font-bold transition flex items-center gap-1.5"
                            >
                              <Database size={10} /> Сохранить конфиг
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

              {/* Verified badge + image */}
              <div className="mt-6 p-4 rounded-xl border border-sky-950/45 bg-[#030614]/80 flex flex-col sm:flex-row items-center gap-4 text-xs">
                <img 
                  src="/src/assets/images/yoomoney_badge_1781080323691.png" 
                  alt="Интегрированная касса"
                  className="w-full sm:w-36 rounded-lg object-cover shadow border border-slate-900"
                  referrerPolicy="no-referrer"
                />
                <div className="grid gap-1">
                  <div className="flex items-center gap-1.5 text-white font-sans font-bold">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>Интегрированная Касса</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal font-sans">
                    Платежи полностью защищены и зашифрованы по стандарту PCI DSS. Доступна оплата картами РФ, СБП и кошельками.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* 5. INFRASTRUCTURE & STUDIO SETTINGS */}
      {activeTab === "settings" && (
        <div className="space-y-6 animate-fade-in" id="settings-panel">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Studio Info Section */}
            <div className={`p-6 rounded-3xl border ${
              isCyber ? "bg-[#091129]/95 border-[#152960]/80 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
            }`}>
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isCyber ? "bg-sky-500/10 text-sky-400" : "bg-neutral-100 text-neutral-800"}`}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-none">Данные Студии</h3>
                  <p className="text-[10px] text-neutral-500 mt-1 uppercase font-mono">Реквизиты для счетов и интерфейсов</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Название веб-студии:</label>
                  <input
                    type="text"
                    value={settings.studio_name}
                    onChange={(e) => setSettings({ ...settings, studio_name: e.target.value })}
                    className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                      isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Юридический адрес:</label>
                  <input
                    type="text"
                    value={settings.studio_address}
                    onChange={(e) => setSettings({ ...settings, studio_address: e.target.value })}
                    className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                      isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                    }`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Email для связи:</label>
                    <input
                      type="text"
                      value={settings.studio_email}
                      onChange={(e) => setSettings({ ...settings, studio_email: e.target.value })}
                      className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                        isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Контактный телефон:</label>
                    <input
                      type="text"
                      value={settings.studio_phone}
                      onChange={(e) => setSettings({ ...settings, studio_phone: e.target.value })}
                      className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                        isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                      }`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Заголовок блока Инфраструктуры:</label>
                  <input
                    type="text"
                    value={settings.studio_infrastructure_title || ""}
                    onChange={(e) => setSettings({ ...settings, studio_infrastructure_title: e.target.value })}
                    className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                      isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Описание блока Инфраструктуры:</label>
                  <textarea
                    value={settings.studio_infrastructure_desc || ""}
                    rows={3}
                    onChange={(e) => setSettings({ ...settings, studio_infrastructure_desc: e.target.value })}
                    className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                      isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Telegram and Connectivity Section */}
            <div className={`p-6 rounded-3xl border ${
              isCyber ? "bg-[#091129]/95 border-[#152960]/80 text-white" : "bg-white border-neutral-200 text-[#1A1A1A]"
            }`}>
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isCyber ? "bg-sky-500/10 text-sky-400" : "bg-neutral-100 text-neutral-800"}`}>
                  <Send size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-none">Уведомления Telegram</h3>
                  <p className="text-[10px] text-neutral-500 mt-1 uppercase font-mono">Шлюз для отправки лидов и отчетов</p>
                </div>
              </div>

              <div className="space-y-4">
                 <div className="flex items-center justify-between p-3 rounded-xl border border-dashed border-neutral-200 mb-2">
                  <span className="text-xs font-bold">Активность бота</span>
                    <button
                      onClick={() => setSettings({ ...settings, telegram_enabled: !settings.telegram_enabled })}
                      className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${
                        settings.telegram_enabled ? "bg-emerald-500" : "bg-neutral-300"
                      }`}
                    >
                      <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${settings.telegram_enabled ? "translate-x-6" : "translate-x-1"}`} />
                    </button>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Telegram API Base URL:</label>
                  <input
                    type="text"
                    value={settings.telegram_api_base}
                    onChange={(e) => setSettings({ ...settings, telegram_api_base: e.target.value })}
                    placeholder="https://api.telegram.org"
                    className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                        isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                    }`}
                  />
                  <p className="text-[9px] text-neutral-500 mt-1 leading-normal italic">
                    Если основной API заблокирован на сервере, укажите URL прокси. По умолчанию: https://api.telegram.org
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Bot Token:</label>
                    <input
                      type="password"
                      value={settings.telegram_bot_token}
                      onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
                      className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                        isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Admin Chat ID:</label>
                    <input
                      type="text"
                      value={settings.telegram_chat_id}
                      onChange={(e) => setSettings({ ...settings, telegram_chat_id: e.target.value })}
                      className={`w-full p-2.5 text-xs rounded-xl border font-mono outline-none ${
                        isCyber ? "bg-[#030614] border-sky-900/50 text-white focus:border-sky-500" : "bg-white border-neutral-200 text-neutral-900 focus:border-neutral-400"
                      }`}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleTestTelegram}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                    isCyber ? "bg-slate-900 text-slate-300 hover:text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  }`}
                >
                  <Send size={13} /> Проверить соединение
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-sky-500/10 mt-6">
            <div className="flex gap-4">
              <button
                type="button"
                onClick={handleExportData}
                className={`px-6 py-3 rounded-2xl font-bold flex items-center gap-2 text-sm transition select-none ${
                  isCyber ? "bg-[#060D25] border border-sky-900 text-sky-400 hover:bg-sky-900/30" : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                <Download size={16} /> Экспорт всех данных
              </button>
              
              <label 
                className={`px-6 py-3 rounded-2xl font-bold flex items-center gap-2 text-sm transition cursor-pointer select-none ${
                  isCyber ? "bg-[#060D25] border border-sky-900 text-sky-400 hover:bg-sky-900/30" : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                <Upload size={16} /> Импорт данных (JSON)
                <input 
                  type="file" 
                  accept=".json" 
                  className="hidden" 
                  onChange={handleImportData} 
                />
              </label>
            </div>
            
            <button
               onClick={() => saveAllSettings(settings)}
               disabled={savingSettings}
               className={`px-10 py-4 rounded-2xl font-bold text-sm transition shadow-lg select-none flex items-center gap-2 ${
                 isCyber 
                   ? "bg-sky-600 hover:bg-sky-500 text-white shadow-sky-900/20" 
                   : "bg-[#1A1A1A] hover:bg-[#2A2A2A] text-white"
               }`}
            >
               {savingSettings ? (
                 <>
                   <RefreshCw size={16} className="animate-spin" />
                   Сохранение...
                 </>
               ) : (
                 <>
                   <CheckCircle size={16} /> Сохранить изменения инфраструктуры
                 </>
               )}
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {viewingInvoiceClient && (
          <InvoiceModal
            isOpen={!!viewingInvoiceClient}
            onClose={() => setViewingInvoiceClient(null)}
            clientEmail={viewingInvoiceClient.email}
            clientOrders={viewingInvoiceClient.orders}
            theme={theme}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
