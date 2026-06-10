import React, { useState, useEffect } from "react";
import { User } from "../types";
import { KeyRound, Mail, User as UserIcon, AlertCircle, Sparkles, LogIn, UserPlus, ShieldAlert, Lock } from "lucide-react";
import { motion } from "motion/react";

interface AuthProps {
  onLogin: (email: string, password: string) => Promise<User>;
  onRegister: (email: string, name: string, password: string) => Promise<User>;
  theme?: "light" | "cyber";
}

export default function Auth({ onLogin, onRegister, theme = "light" }: AuthProps) {
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [email, setEmail] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [demoLoginsEnabled, setDemoLoginsEnabled] = useState<boolean>(true);

  useEffect(() => {
    // Check if demo logins are enabled on backend
    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        if (data && data.demo_logins_enabled !== undefined) {
          setDemoLoginsEnabled(data.demo_logins_enabled);
        }
      })
      .catch(err => console.error("Error loading config settings", err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (!isLogin && !name)) {
      setErrorMsg("Пожалуйста, заполните необходимые поля");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      if (isLogin) {
        await onLogin(email, password);
      } else {
        await onRegister(email, name, password);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Ошибка авторизации. Проверьте правильность введенных данных.");
    } finally {
      setLoading(false);
    }
  };

  const autofillDemoUser = (type: "admin" | "client") => {
    if (!demoLoginsEnabled) {
      setErrorMsg("Демо-вход в систему ограничен администратором.");
      return;
    }
    if (type === "admin") {
      setEmail("admin@cryteam.ru");
      setName("Администратор");
      setPassword("admin123");
    } else {
      setEmail("fastuser@cryteam.ru");
      setName("Дмитрий Клиент");
      setPassword("client123");
    }
    setIsLogin(true);
  };

  const isCyber = theme === "cyber";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      whileHover={{ y: -2 }}
      className={`max-w-md w-full mx-auto rounded-3xl p-6 sm:p-8 relative font-sans shadow-lg border transition-all duration-300 ${
        isCyber 
          ? "bg-[#091128]/85 border-[#1A2E66] text-slate-100 shadow-[0_0_30px_rgba(56,189,248,0.08)]" 
          : "bg-white border-neutral-200 text-[#1A1A1A]"
      }`} 
      id="auth-panel-container"
    >
      
      <div className="text-center mb-6">
        <span className={`text-[10px] font-mono px-3 py-1 rounded-full uppercase tracking-wider ${
          isCyber ? "bg-[#1E2E6D] text-sky-400" : "bg-neutral-100 text-neutral-600"
        }`}>
          Персональный доступ
        </span>
        <h3 className={`text-2xl font-serif italic mt-3 font-semibold ${
          isCyber ? "text-white" : "text-[#1A1A1A]"
        }`}>
          {isLogin ? "Вход в Личный Кабинет" : "Регистрация Клиента"}
        </h3>
        <p className={`text-xs mt-1 ${isCyber ? "text-neutral-400" : "text-neutral-450"}`}>
          {isLogin ? "Авторизуйтесь для просмотра ваших заказов и платежей" : "Заведите аккаунт для заказа современных IT-решений"}
        </p>
      </div>

      {errorMsg && (
        <div className={`p-3 border rounded-2xl flex items-start gap-2 text-xs mb-5 ${
          isCyber ? "bg-red-950/40 border-red-900/60 text-red-300" : "bg-red-50 border-red-200 text-red-700"
        }`} id="auth-error-box">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
        
        {!isLogin && (
          <div>
            <label className={`block font-semibold mb-1 ${isCyber ? "text-neutral-350" : "text-neutral-500"}`}>Имя или Название организации *</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-400">
                <UserIcon size={14} />
              </span>
              <input
                type="text"
                id="auth-register-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full rounded-xl pl-9 pr-3 py-2.5 font-sans focus:outline-none transition border ${
                  isCyber 
                    ? "bg-[#040817] border-[#1C2C5E] text-white focus:border-[#38BDF8]" 
                    : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
                }`}
                placeholder="Иван Петров"
                required={!isLogin}
              />
            </div>
          </div>
        )}

        <div>
          <label className={`block font-semibold mb-1 ${isCyber ? "text-neutral-350" : "text-neutral-500"}`}>Электронная почта *</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-400">
              <Mail size={14} />
            </span>
            <input
              type="email"
              id="auth-email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full rounded-xl pl-9 pr-3 py-2.5 font-sans focus:outline-none transition border ${
                isCyber 
                  ? "bg-[#040817] border-[#1C2C5E] text-white focus:border-[#38BDF8]" 
                  : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
              }`}
              required
            />
          </div>
        </div>

        <div>
          <label className={`block font-semibold mb-1 ${isCyber ? "text-neutral-350" : "text-neutral-500"}`}>Пароль *</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-400">
              <KeyRound size={14} />
            </span>
            <input
              type="password"
              id="auth-password-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full rounded-xl pl-9 pr-3 py-2.5 font-sans focus:outline-none transition border ${
                isCyber 
                  ? "bg-[#040817] border-[#1C2C5E] text-white focus:border-[#38BDF8]" 
                  : "bg-neutral-50 border-neutral-200 text-[#1A1A1A] focus:border-neutral-400"
              }`}
              placeholder="••••••••"
              required
            />
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.985 }}
          type="submit"
          disabled={loading}
          id="auth-submit-btn"
          className={`w-full py-3 font-bold rounded-xl transition duration-150 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 mt-2 ${
            isCyber 
              ? "bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white" 
              : "bg-[#1A1A1A] hover:bg-[#2A2A2A] text-white"
          }`}
        >
          {loading ? (
            <span className="block border-2 border-neutral-350 border-t-white rounded-full w-4 h-4 animate-spin"></span>
          ) : isLogin ? (
            <>
              <LogIn size={14} /> Войти в систему
            </>
          ) : (
            <>
              <UserPlus size={14} /> Создать аккаунт
            </>
          )}
        </motion.button>
      </form>

      {/* Switch tab buttons */}
      <div className="text-center mt-4">
        <button
          onClick={() => {
            setIsLogin(!isLogin);
            setErrorMsg("");
          }}
          className={`text-xs font-sans font-medium transition cursor-pointer ${
            isCyber ? "text-sky-400 hover:text-sky-300" : "text-neutral-550 hover:text-[#1A1A1A]"
          }`}
          id="auth-switch-tab"
        >
          {isLogin ? "Еще нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти со своим логином"}
        </button>
      </div>

      {/* Helper fast-testing tools box */}
      <div className={`mt-6 border-t pt-4 ${isCyber ? "border-[#1A2E66]/60" : "border-neutral-200"}`} id="demo-credentials-box">
        <span className="block text-[10px] uppercase font-mono tracking-wider text-center mb-2.5 flex items-center justify-center gap-1">
          <Sparkles size={11} className={isCyber ? "text-sky-400 animate-pulse" : "text-[#1A1A1A]"} />
          <span className={isCyber ? "text-slate-400" : "text-neutral-400"}>Быстрый демо-вход для тестирования</span>
        </span>

        {demoLoginsEnabled ? (
          <div className="grid grid-cols-2 gap-2">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => autofillDemoUser("admin")}
              id="btn-demo-admin"
              className={`px-2.5 py-2 rounded-xl transition text-[11px] font-mono cursor-pointer text-center font-bold border ${
                isCyber 
                  ? "bg-[#060D26] hover:bg-[#11204C] text-sky-400 border-[#1E2E6E]" 
                  : "bg-white hover:bg-neutral-50 text-neutral-700 border-neutral-200"
              }`}
            >
              Администратор
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => autofillDemoUser("client")}
              id="btn-demo-client"
              className={`px-2.5 py-2 rounded-xl transition text-[11px] font-mono cursor-pointer text-center font-bold border ${
                isCyber 
                  ? "bg-[#060D26] hover:bg-[#11204C] text-sky-400 border-[#1E2E6E]" 
                  : "bg-white hover:bg-neutral-50 text-neutral-700 border-neutral-200"
              }`}
            >
              Клиент
            </motion.button>
          </div>
        ) : (
          <div className={`p-3.5 rounded-xl border flex items-center gap-2.5 justify-center ${
            isCyber ? "bg-[#1C1221] border-[#3B1F34] text-red-300" : "bg-red-50/70 border-red-205 text-red-700"
          }`}>
            <Lock size={13} className="text-red-500 shrink-0" />
            <span className="text-[10px] font-mono leading-relaxed uppercase tracking-wider font-bold">
              Демо-вход заблокирован админом
            </span>
          </div>
        )}

        <p className={`text-[10px] mt-3 text-center leading-relaxed ${isCyber ? "text-neutral-500" : "text-neutral-400"}`}>
          Входя под демонстрационными профилями, вы сможете протестировать весь цикл: генерации автоматической отчетности, проведение платежей, добавление товаров.
        </p>
      </div>

    </motion.div>
  );
}
