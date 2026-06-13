import { useState, useEffect } from "react";
import { HashRouter, Routes, Route, Link, useNavigate, useLocation, Navigate } from "react-router-dom";
import Catalog from "./components/Catalog";
import Portfolio from "./components/Portfolio";
import Dashboard from "./components/Dashboard";
import AdminPanel from "./components/AdminPanel";
import Auth from "./components/Auth";
import Footer from "./components/Footer";
import TechStack from "./components/TechStack";
import { Service, Order, Notification, PortfolioProject, User } from "./types";
import { 
  LogOut, LayoutDashboard, Briefcase, Database, Sparkles, 
  FolderClosed, Users, ShieldAlert, MonitorPlay, Code, Sun, Moon,
  Bell, ChevronDown, X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

function HelpPage({ theme }: { theme: "light" | "cyber" }) {
  const [contactInfo, setContactInfo] = React.useState({
    email: "info@cryteam.ru",
    telegram: "@cryteam_support",
    telegramLink: "https://t.me/cryteam_support",
    phone: "+7 (495) 000-00-00",
    address: ""
  });

  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          setContactInfo(prev => ({
            ...prev,
            email: data.studio_email || prev.email,
            phone: data.studio_phone || prev.phone,
            address: data.studio_address || prev.address,
            telegramLink: data.telegram_link || prev.telegramLink,
          }));
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchSettings();
  }, []);

  return (
    <div className="py-24 px-4 text-center max-w-2xl mx-auto">
      <h2 className={`text-3xl font-normal tracking-tight mb-8 ${theme === "cyber" ? "text-white" : "text-[#1C2C40]"}`}>Контакты</h2>
      <div className={`p-8 rounded-xl border space-y-6 text-left ${theme === "cyber" ? "border-slate-800 bg-[#091128]/50" : "border-neutral-200 bg-white"}`}>
        <p className={`font-sans ${theme === "cyber" ? "text-slate-300" : "text-neutral-600"}`}>
          Если у вас возникли вопросы или вам требуется поддержка проекта, вы можете связаться с нами:
        </p>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className={`font-bold min-w-[70px] ${theme === "cyber" ? "text-sky-400" : "text-neutral-900"}`}>Email:</span>
            <a href={`mailto:${contactInfo.email}`} className="hover:underline text-sm">{contactInfo.email}</a>
          </div>
          <div className="flex items-center gap-3">
            <span className={`font-bold min-w-[70px] ${theme === "cyber" ? "text-sky-400" : "text-neutral-900"}`}>Telegram:</span>
            <a href={contactInfo.telegramLink} target="_blank" rel="noopener noreferrer" className="hover:underline text-sm">{contactInfo.telegramLink}</a>
          </div>
          <div className="flex items-center gap-3">
            <span className={`font-bold min-w-[70px] ${theme === "cyber" ? "text-sky-400" : "text-neutral-900"}`}>Телефон:</span>
            <a href={`tel:${contactInfo.phone}`} className="hover:underline text-sm">{contactInfo.phone}</a>
          </div>
          {contactInfo.address && (
            <div className="flex items-center gap-3">
              <span className={`font-bold min-w-[70px] ${theme === "cyber" ? "text-sky-400" : "text-neutral-900"}`}>Адрес:</span>
              <span className="text-sm">{contactInfo.address}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const activePage = location.pathname === "/" ? "home" : location.pathname.substring(1);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("cryteam_token"));

  // Theme control state: "light" (pure clean white background) or "cyber" (dark blue with cyan glowing gradients)
  const [theme, setTheme] = useState<"light" | "cyber">(() => {
    return (localStorage.getItem("cryteam_theme") as "light" | "cyber") || "cyber";
  });

  const toggleTheme = () => {
    const next = theme === "light" ? "cyber" : "light";
    setTheme(next);
    localStorage.setItem("cryteam_theme", next);
  };

  const [showBanner, setShowBanner] = useState<boolean>(true);

  // Loaded data states
  const [services, setServices] = useState<Service[]>([]);
  const [portfolioProjects, setPortfolioProjects] = useState<PortfolioProject[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // Fetch control loaders
  const [loadingServices, setLoadingServices] = useState<boolean>(true);
  const [loadingPortfolio, setLoadingPortfolio] = useState<boolean>(true);
  const [loadingUser, setLoadingUser] = useState<boolean>(false);
  const [orderingServiceId, setOrderingServiceId] = useState<number | null>(null);

  // Load public catalog and portfolio
  const loadPublicData = async () => {
    try {
      const servicesRes = await fetch("/api/services");
      if (servicesRes.ok) {
        const data = await servicesRes.json();
        setServices(data);
      }
    } catch (e) {
      console.error("Error loading services", e);
    } finally {
      setLoadingServices(false);
    }

    try {
      const portfolioRes = await fetch("/api/portfolio");
      if (portfolioRes.ok) {
        const data = await portfolioRes.json();
        setPortfolioProjects(data);
      }
    } catch (e) {
      console.error("Error loading portfolio", e);
    } finally {
      setLoadingPortfolio(false);
    }
  };

  // Load private user data (orders, notifications)
  const loadPrivateUserData = async (currentToken: string) => {
    try {
      const headers = { "x-auth-token": currentToken };
      
      const ordersRes = await fetch("/api/orders", { headers });
      if (ordersRes.ok) {
        const data = await ordersRes.json();
        setOrders(data);
      }

      const notifRes = await fetch("/api/notifications", { headers });
      if (notifRes.ok) {
        const data = await notifRes.json();
        setNotifications(data);
      }
    } catch (e) {
      console.error("Error loading private user data", e);
    }
  };

  // Check current session
  const verifySession = async (currentToken: string) => {
    setLoadingUser(true);
    try {
      const res = await fetch("/api/auth/me", {
        headers: { "x-auth-token": currentToken }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        await loadPrivateUserData(currentToken);
      } else {
        // Clear stale token
        logout();
      }
    } catch (e) {
      console.error("Error verifying token", e);
      logout();
    } finally {
      setLoadingUser(false);
    }
  };

  useEffect(() => {
    loadPublicData();
    if (token) {
      verifySession(token);
    }
  }, []);

  useEffect(() => {
    // Check both standard location.search and raw URL just in case HashRouter missed it
    const searchString = location.search || window.location.search || (window.location.href.split("?")[1] ? "?" + window.location.href.split("?")[1] : "");
    if (searchString.includes("yookassa_status=check") && token) {
      const searchParams = new URLSearchParams(searchString);
      const orderId = searchParams.get("order_id") || searchParams.get("?order_id");
      
      const checkPayment = async () => {
        if (orderId) {
          try {
            // Give Yookassa 2s to sync internally before we ping them
            await new Promise(resolve => setTimeout(resolve, 2000));
            await fetch(`/api/orders/${orderId.replace(/[^0-9]/g, '')}/yookassa-check`, {
              method: 'POST',
              headers: { "x-auth-token": token }
            });
          } catch (e) {
            console.error("Failed to check yookassa payment status");
          }
        }
        loadPrivateUserData(token);
        navigate("/cabinet", { replace: true });
        
        // Clean up URL if possible
        if (window.history.replaceState) {
           const cleanUrl = window.location.href.split('?')[0];
           window.history.replaceState(null, '', cleanUrl);
        }
      };
      
      checkPayment();
    }
  }, [location.search, token, navigate]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Ошибка входа в систему");
    }

    localStorage.setItem("cryteam_token", data.token);
    setToken(data.token);
    setUser(data.user);
    await loadPrivateUserData(data.token);
    return data.user;
  };

  const register = async (email: string, name: string, password: string): Promise<User> => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Ошибка регистрации");
    }

    localStorage.setItem("cryteam_token", data.token);
    setToken(data.token);
    setUser(data.user);
    await loadPrivateUserData(data.token);
    return data.user;
  };

  const logout = async () => {
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "x-auth-token": token }
        });
      } catch (e) {
        console.error("Logout network warning", e);
      }
    }
    localStorage.removeItem("cryteam_token");
    setToken(null);
    setUser(null);
    setOrders([]);
    setNotifications([]);
    navigate("/");
  };

  // Create client project order
  const handleOrderService = async (serviceId: number, contactInfo: string) => {
    if (!token) return;
    setOrderingServiceId(serviceId);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token
        },
        body: JSON.stringify({ service_id: serviceId, contact_info: contactInfo })
      });

      if (res.ok) {
        await loadPrivateUserData(token);
        // Switch to client cabinet so they can immediately see the order and pay it!
        navigate("/cabinet");
      } else {
        const data = await res.json();
        alert(data.error || "Не удалось оформить заказ");
      }
    } catch (e) {
      alert("Ошибка сети при отправке заказа.");
    } finally {
      setOrderingServiceId(null);
    }
  };

  // Create custom calculation order
  const handleCustomOrder = async (details: { customName: string; customPrice: number; customDays: number }) => {
    if (!token) return;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token
        },
        body: JSON.stringify({
          customName: details.customName,
          customPrice: details.customPrice
        })
      });

      if (res.ok) {
        await loadPrivateUserData(token);
        // Switch to client cabinet so they can immediately see the order and pay it!
        navigate("/cabinet");
      } else {
        const data = await res.json();
        alert(data.error || "Не удалось оформить индивидуальный заказ");
      }
    } catch (e) {
      alert("Ошибка сети при отправке кастомного заказа.");
    }
  };

  // Pay order simulated checkout
  const handlePayOrder = async (id: number, cardDetails: { cardNumber: string; cardHolder: string; secureCode: string }) => {
    if (!token) return;

    const res = await fetch(`/api/orders/${id}/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auth-token": token
      },
      body: JSON.stringify(cardDetails)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Ошибка проведения платежа");
    }

    await loadPrivateUserData(token);
  };

  // Pay order via YooKassa (returns redirect_url)
  const handleYookassaPayOrder = async (id: number): Promise<string> => {
    if (!token) return "";

    const res = await fetch(`/api/orders/${id}/yookassa-payment`, {
      method: "POST",
      headers: {
        "x-auth-token": token
      }
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Ошибка инициализации платежа ЮKassa");
    }

    return data.redirect_url || "";
  };

  // Mark notification read
  const handleMarkNotificationRead = async (id: number) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "POST",
        headers: { "x-auth-token": token }
      });
      if (res.ok) {
        await loadPrivateUserData(token);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Clear notifications read
  const handleClearNotifications = async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/notifications/clear", {
        method: "POST",
        headers: { "x-auth-token": token }
      });
      if (res.ok) {
        await loadPrivateUserData(token);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Admin: update project order status
  const handleUpdateOrderStatus = async (id: number, details: { status: Order["status"]; progress: number; custom_report?: string; price?: number; billing_status?: Order["billing_status"] }) => {
    if (!token) return;

    const res = await fetch(`/api/orders/${id}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-auth-token": token
      },
      body: JSON.stringify(details)
    });

    if (res.ok) {
      await loadPrivateUserData(token);
    } else {
      const data = await res.json();
      throw new Error(data.error || "Ошибка обновления");
    }
  };

  // Admin: add service in catalog
  const handleAddService = async (newService: Omit<Service, "id">) => {
    if (!token) return;

    const res = await fetch("/api/services", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auth-token": token
      },
      body: JSON.stringify(newService)
    });

    if (res.ok) {
      await loadPublicData();
    } else {
      const data = await res.json();
      throw new Error(data.error || "Ошибка добавления услуги");
    }
  };

  // Admin: edit service description or price
  const handleEditService = async (id: number, updatedService: Omit<Service, "id">) => {
    if (!token) return;

    const res = await fetch(`/api/services/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-auth-token": token
      },
      body: JSON.stringify(updatedService)
    });

    if (res.ok) {
      await loadPublicData();
    } else {
      const data = await res.json();
      throw new Error(data.error || "Ошибка изменения услуги");
    }
  };

  // Admin: delete service from catalog
  const handleDeleteService = async (id: number) => {
    if (!token) return;

    const confirmed = window.confirm("Вы уверены, что хотите удалить эту услугу из каталога?");
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/services/${id}`, {
        method: "DELETE",
        headers: { "x-auth-token": token }
      });
      if (res.ok) {
        await loadPublicData();
      }
    } catch (e) {
      alert("Не удалось удалить услугу");
    }
  };

  // Admin: add work in portfolio
  const handleAddPortfolioProject = async (project: Omit<PortfolioProject, "id" | "created_at">) => {
    if (!token) return;

    const res = await fetch("/api/portfolio", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auth-token": token
      },
      body: JSON.stringify(project)
    });

    if (res.ok) {
      await loadPublicData();
    } else {
      const data = await res.json();
      throw new Error(data.error || "Ошибка создания в портфолио");
    }
  };

  // Admin: delete work from portfolio
  const handleDeletePortfolioProject = async (id: number) => {
    if (!token) return;

    const confirmed = window.confirm("Вы действительно хотите удалить проект из портфолио?");
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/portfolio/${id}`, {
        method: "DELETE",
        headers: { "x-auth-token": token }
      });
      if (res.ok) {
        await loadPublicData();
      }
    } catch (e) {
      alert("Не удалось удалить проект");
    }
  };

  const handleEditPortfolioProject = async (id: number, project: Omit<PortfolioProject, "id" | "created_at">) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/portfolio/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token
        },
        body: JSON.stringify(project)
      });
      if (res.ok) {
        await loadPublicData();
      } else {
        const data = await res.json();
        throw new Error(data.error || "Ошибка обновления в портфолио");
      }
    } catch (e) {
      alert("Не удалось обновить проект");
    }
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans antialiased transition-colors duration-500 ${
      theme === "cyber" 
        ? "bg-[#111624] text-slate-100" 
        : "bg-[#F4F6FA] text-[#1F2937]"
    }`} id="main-app-container">
      
      {/* HEADER SECTION - Sophisticated Minimalist Human Design */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b transition-all duration-300 ${
        theme === "cyber" ? "bg-[#0e111a] border-[#242d3d]" : "bg-white border-neutral-200"
      }`} id="main-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          
          {/* Left Block: Logo + Navigation Links */}
          <div className="flex items-center space-x-8">
            {/* Logo Name */}
            <div className="flex items-center space-x-3 cursor-pointer select-none" onClick={() => navigate("/")} id="logo-block">
              <span className={`font-sans font-normal text-xl tracking-tight leading-none uppercase ${
                theme === "cyber" ? "text-white" : "text-[#1C2C40]"
              }`}>
                CRYTEAM
              </span>
            </div>

            {/* Navigation controls */}
            <nav className="hidden lg:flex items-center space-x-5" id="desktop-nav">
              <button
                onClick={() => navigate("/")}
                className={`text-[13px] font-medium transition cursor-pointer ${
                  activePage === "home" 
                    ? "text-white font-semibold"
                    : "text-[#8a95a5] hover:text-white"
                }`}
              >
                <span>Услуги</span>
              </button>
              <button
                onClick={() => navigate("/portfolio")}
                className={`text-[13px] font-medium transition cursor-pointer ${
                  activePage === "portfolio" 
                    ? "text-white font-semibold"
                    : "text-[#8a95a5] hover:text-white"
                }`}
              >
                Портфолио
              </button>
              <button
                onClick={() => navigate("/cabinet")}
                className={`text-[13px] font-medium transition cursor-pointer ${
                  activePage === "cabinet" 
                    ? "text-white font-semibold"
                    : "text-[#8a95a5] hover:text-white"
                }`}
              >
                <span>Личный Кабинет</span>
              </button>
              <Link
                to="/help"
                className={`text-[13px] font-medium transition ${activePage === "help" ? "text-white font-semibold" : "text-[#8a95a5] hover:text-white"}`}
              >
                Помощь
              </Link>
            </nav>
          </div>

          {/* Right Block: Theme Switcher & Profile widget */}
          <div className="flex items-center space-x-4" id="auth-header-block">
            {/* Theme switcher toggle */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleTheme}
              className={`p-1.5 rounded border transition cursor-pointer flex items-center justify-center ${
                theme === "cyber" 
                  ? "bg-[#181c28] border-[#242d3d] text-[#8a95a5] hover:bg-[#1c2232]" 
                  : "bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
              title={theme === "cyber" ? "Включить классическую светлую тему" : "Включить темную системную тему"}
            >
              {theme === "cyber" ? <Sun size={13} /> : <Moon size={13} />}
            </motion.button>

            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden md:block text-right leading-none">
                  <span className={`block text-xs font-semibold leading-none font-sans ${theme === "cyber" ? "text-[#cfd6e0]" : "text-[#1C403C]"}`}>
                    {user.email}
                  </span>
                  <span className={`text-[10px] font-mono leading-none mt-1 block ${theme === "cyber" ? "text-[#8a95a5]" : "text-neutral-550"}`}>
                    ID: #{user.id || "6409"}
                  </span>
                </div>

                <button
                  onClick={logout}
                  id="btn-header-logout"
                  className={`p-1.5 rounded transition duration-250 cursor-pointer border ${
                    theme === "cyber"
                      ? "bg-[#181c28] border-[#242d3d] text-[#8a95a5] hover:text-red-400 hover:bg-red-950/20"
                      : "bg-white border-neutral-200 text-neutral-500 hover:text-red-500"
                  }`}
                  title="Выйти"
                >
                  <LogOut size={13} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate("/cabinet")}
                className={`px-3 py-1.5 font-semibold rounded text-xs transition duration-200 cursor-pointer flex items-center gap-1.5 shadow-sm ${
                  theme === "cyber"
                    ? "bg-blue-600 hover:bg-blue-500 text-white"
                    : "bg-[#E30613] hover:bg-[#C2040E] text-white"
                }`}
                id="btn-header-login-cabinet"
              >
                <LayoutDashboard size={13} className="text-white" />
                <span>Личный Кабинет</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile quick-bar navigation */}
        <div className={`flex md:hidden border-t transition-all overflow-x-auto ${
          theme === "cyber" ? "border-[#152758] bg-[#040817]" : "border-neutral-200 bg-white"
        }`} id="mobile-nav">
          <button
            onClick={() => navigate("/")}
            className={`flex-none px-4 py-3 text-center text-xs font-semibold transition cursor-pointer ${
              activePage === "home" 
                ? theme === "cyber" ? "text-sky-400 font-bold" : "text-[#E30613] font-bold"
                : "text-neutral-400"
            }`}
          >
            Услуги
          </button>
          <button
            onClick={() => navigate("/portfolio")}
            className={`flex-none px-4 py-3 text-center text-xs font-semibold transition cursor-pointer ${
              activePage === "portfolio" 
                ? theme === "cyber" ? "text-sky-400 font-bold" : "text-[#E30613] font-bold"
                : "text-neutral-400"
            }`}
          >
            Портфолио
          </button>
          <button
            onClick={() => navigate("/cabinet")}
            className={`flex-none px-4 py-3 text-center text-xs font-semibold transition cursor-pointer ${
              activePage === "cabinet" 
                ? theme === "cyber" ? "text-sky-400 font-bold" : "text-[#E30613] font-bold"
                : "text-neutral-400"
            }`}
          >
            Кабинет
          </button>
          <button
            onClick={() => navigate("/help")}
            className={`flex-none px-4 py-3 text-center text-xs font-semibold transition cursor-pointer ${
              activePage === "help" 
                ? theme === "cyber" ? "text-sky-400 font-bold" : "text-[#E30613] font-bold"
                : "text-neutral-400"
            }`}
          >
            Помощь
          </button>
        </div>
      </header>

      {/* RENDER MAIN CONTROLLER VIEWS */}
      <main className="flex-grow">
        <AnimatePresence mode="wait">
          <motion.div key={location.pathname}>
            <Routes location={location}>
            <Route path="/" element={
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="space-y-16 pb-20"
              >
                  <div className={`relative overflow-hidden py-16 sm:py-24 border-b transition-colors duration-500 ${
                    theme === "cyber" 
                      ? "bg-gradient-to-b from-[#08153A]/30 via-transparent to-transparent border-[#152758]/50" 
                      : "bg-white border-b border-neutral-200"
                  }`} id="hero-banner">
                    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">

                      <h1 className={`font-sans font-normal text-4xl sm:text-6xl tracking-tight leading-[115%] transition-colors ${
                        theme === "cyber" ? "text-white" : "text-[#1C2C40]"
                      }`}>
                        Мы
                        <span className={`font-sans not-italic font-normal block mt-2 ${
                          theme === "cyber" 
                            ? "text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-sky-200 to-blue-400" 
                            : "text-[#E30613]"
                        }`}>
                          CRYTEAM
                        </span>
                      </h1>

                      <p className={`mt-8 text-sm sm:text-base max-w-2xl mx-auto font-sans leading-relaxed transition-colors ${
                        theme === "cyber" ? "text-slate-300" : "text-neutral-600"
                      }`}>
                        Мы — независимая студия CRYTEAM. Разрабатываем эстетичные, быстрые и технологичные цифровые решения: от различных современных сайтов до многофункциональных ботов для абсолютно любых бизнес-задач (в особенности для Telegram).
                      </p>

                      <div className="mt-10 flex flex-wrap justify-center gap-3">
                        <motion.a
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          href="#catalog-section"
                          className={`px-8 py-3.5 font-bold rounded-lg text-sm transition flex items-center gap-2 select-none ${
                            theme === "cyber"
                              ? "bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white shadow-[0_0_20px_rgba(56,189,248,0.3)]"
                              : "bg-[#E30613] hover:bg-[#C2040E] text-white"
                          }`}
                        >
                          Выбрать готовую услугу
                        </motion.a>
                        
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => navigate("/portfolio")}
                          className={`px-8 py-3.5 border font-bold rounded-lg text-sm transition cursor-pointer select-none ${
                            theme === "cyber"
                              ? "bg-[#060C21]/60 hover:bg-[#121F47]/60 border-[#1B2F6E] text-sky-400"
                              : "bg-white hover:bg-neutral-50 border-neutral-200 text-[#1A1A1A]"
                          }`}
                        >
                          Посмотреть портфолио
                        </motion.button>
                      </div>

                      <div className={`mt-16 text-center text-xs border-t py-4 max-w-lg mx-auto ${
                        theme === "cyber" ? "border-[#152758]/55 text-slate-400" : "border-neutral-200 text-neutral-500"
                      }`}>
                        Веб-студия CRYTEAM проектирует индивидуальные продукты под требования современной розницы, логистики и интеллектуального менеджмента.
                      </div>
                    </div>
                  </div>

                  <Catalog
                    services={services}
                    user={user}
                    onOrder={handleOrderService}
                    onNavigateToAuth={() => {
                      navigate("/cabinet");
                    }}
                    loadingOrderId={orderingServiceId}
                    theme={theme}
                  />

                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <TechStack theme={theme} />
                  </div>
              </motion.div>
              } />

              <Route path="/portfolio" element={
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                >
                  <Portfolio
                    projects={portfolioProjects}
                    user={user}
                    onAddProject={handleAddPortfolioProject}
                    onDeleteProject={handleDeletePortfolioProject}
                    onEditProject={handleEditPortfolioProject}
                    theme={theme}
                  />
                </motion.div>
              } />

              <Route path="/cabinet" element={
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="py-8"
                >
                  {loadingUser ? (
                    <div className="text-center py-20">
                      <span className={`block border-4 rounded-full w-12 h-12 animate-spin mx-auto mb-4 ${
                        theme === "cyber" ? "border-[#12204B] border-t-sky-400" : "border-neutral-200 border-t-neutral-800"
                      }`}></span>
                      <p className={`font-mono text-xs ${theme === "cyber" ? "text-slate-400" : "text-neutral-550"}`}>Проверка защищенного сеанса...</p>
                    </div>
                  ) : user ? (
                    user.role === "admin" ? (
                      <AdminPanel
                        user={user}
                        orders={orders}
                        services={services}
                        portfolioProjects={portfolioProjects}
                        onUpdateOrderStatus={handleUpdateOrderStatus}
                        onAddService={handleAddService}
                        onEditService={handleEditService}
                        onDeleteService={handleDeleteService}
                        theme={theme}
                      />
                    ) : (
                      <Dashboard
                        user={user}
                        orders={orders}
                        notifications={notifications}
                        onPayOrder={handlePayOrder}
                        onPayYookassa={handleYookassaPayOrder}
                        onMarkNotificationRead={handleMarkNotificationRead}
                        onClearNotifications={handleClearNotifications}
                        onRefreshData={() => {
                          if (token) loadPrivateUserData(token);
                        }}
                        theme={theme}
                      />
                    )
                  ) : (
                    <div className="max-w-xl mx-auto px-4 mt-8">
                      <Auth 
                        onLogin={login} 
                        onRegister={register} 
                        theme={theme}
                      />
                    </div>
                  )}
                </motion.div>
              } />

              <Route path="/help" element={
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                >
                  <HelpPage theme={theme} />
                </motion.div>
              } />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* FOOTER */}
      <Footer theme={theme} />
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
