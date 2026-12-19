import {
  Code2, Cpu, Database, Terminal, Laptop, Settings, Shield, BarChart3,
  Globe, Cloud, Bot, Lock,
  type LucideIcon,
} from "lucide-react";
import type { TechCategory } from "../types";

/** Ключ иконки (хранится в БД) → компонент lucide. Список должен совпадать с TECH_ICONS в server.ts. */
export const TECH_ICON_MAP: Record<string, LucideIcon> = {
  code: Code2,
  cpu: Cpu,
  database: Database,
  terminal: Terminal,
  laptop: Laptop,
  settings: Settings,
  shield: Shield,
  chart: BarChart3,
  globe: Globe,
  cloud: Cloud,
  bot: Bot,
  lock: Lock,
};

export const TECH_ICON_LABELS: Record<string, string> = {
  code: "Код",
  cpu: "Процессор",
  database: "База данных",
  terminal: "Терминал",
  laptop: "Интерфейс",
  settings: "Настройки",
  shield: "Защита",
  chart: "Графики",
  globe: "Веб",
  cloud: "Облако",
  bot: "Бот",
  lock: "Замок",
};

export const TECH_CATEGORY_LABELS: Record<TechCategory, string> = {
  frontend: "Фронтенд",
  backend: "Бэкенд",
  db: "Базы данных",
  sec: "Безопасность",
  other: "Другое",
};

export function techIcon(name: string): LucideIcon {
  return TECH_ICON_MAP[name] || Code2;
}
