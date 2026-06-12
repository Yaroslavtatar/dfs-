import React, { useState } from "react";
import { User } from "../types";
import { LogIn, UserPlus, AlertCircle, Mail, KeyRound, User as UserIcon } from "lucide-react";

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

  const isCyber = theme === "cyber";

  return (
    <div className={`max-w-md w-full mx-auto rounded-none p-8 ${
      isCyber ? "bg-[#0b0c10] text-[#c5c6c7] border border-[#1f2833]" : "bg-[#f3f4f6] border border-[#d1d5db] text-[#111827]"
    }`}>
      
      <div className="mb-6">
        <h3 className="text-xl font-medium">
          {isLogin ? "Вход в систему" : "Регистрация"}
        </h3>
      </div>

      {errorMsg && (
        <div className={`p-3 text-sm mb-6 ${
          isCyber ? "text-red-400 bg-red-950/30" : "text-red-600 bg-red-50"
        }`}>
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        
        {!isLogin && (
          <div>
            <label className={`block text-xs uppercase tracking-wider mb-2 ${isCyber ? "text-neutral-500" : "text-neutral-500"}`}>Имя</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`w-full p-2.5 text-sm outline-none transition-colors ${
                isCyber 
                  ? "bg-[#1f2833] text-white focus:bg-[#2b3744]" 
                  : "bg-white border focus:border-neutral-400"
              }`}
              required={!isLogin}
            />
          </div>
        )}

        <div>
          <label className={`block text-xs uppercase tracking-wider mb-2 ${isCyber ? "text-neutral-500" : "text-neutral-500"}`}>Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`w-full p-2.5 text-sm outline-none transition-colors ${
              isCyber 
                ? "bg-[#1f2833] text-white focus:bg-[#2b3744]" 
                : "bg-white border focus:border-neutral-400"
            }`}
            required
          />
        </div>

        <div>
          <label className={`block text-xs uppercase tracking-wider mb-2 ${isCyber ? "text-neutral-500" : "text-neutral-500"}`}>Пароль</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`w-full p-2.5 text-sm outline-none transition-colors ${
              isCyber 
                ? "bg-[#1f2833] text-white focus:bg-[#2b3744]" 
                : "bg-white border focus:border-neutral-400"
            }`}
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 mt-4 text-sm font-medium transition-colors disabled:opacity-50 ${
            isCyber 
              ? "bg-[#45a29e] hover:bg-[#66fcf1] text-[#0b0c10]" 
              : "bg-neutral-800 hover:bg-neutral-900 text-white"
          }`}
        >
          {loading ? "..." : isLogin ? "Войти" : "Продолжить"}
        </button>
      </form>

      <div className="mt-6 border-t pt-4 border-neutral-700/30">
        <button
          onClick={() => {
            setIsLogin(!isLogin);
            setErrorMsg("");
          }}
          className={`text-xs underline-offset-4 hover:underline ${
            isCyber ? "text-neutral-400" : "text-neutral-500"
          }`}
        >
          {isLogin ? "Создать новый аккаунт" : "У меня уже есть аккаунт"}
        </button>
      </div>

    </div>
  );
}
