import type TelegramBot from "node-telegram-bot-api";
import type { BotUser, Db } from "./service";

export type Markup = TelegramBot.InlineKeyboardMarkup;
export type Button = TelegramBot.InlineKeyboardButton;

export const btn = (text: string, data: string): Button => ({ text, callback_data: data });
export const urlBtn = (text: string, url: string): Button => ({ text, url });
export const kb = (rows: Button[][]): Markup => ({ inline_keyboard: rows });

export const NOOP = "noop";
export const BACK_TO_MENU: Button = btn("« Меню", "m:menu");

/** Строка «‹ 2/5 ›» под списком; prefix — callback без номера страницы. */
export function pagerRow(prefix: string, page: number, total: number, pageSize: number): Button[] | null {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return [
    page > 0 ? btn("‹ Назад", `${prefix}:${page - 1}`) : btn("·", NOOP),
    btn(`${page + 1} / ${pages}`, NOOP),
    page < pages - 1 ? btn("Далее ›", `${prefix}:${page + 1}`) : btn("·", NOOP),
  ];
}

/** Состояния диалога, когда бот ждёт от человека обычный текст. */
export type FlowState =
  | { kind: "client_custom_desc" }
  | { kind: "client_contact"; service: number | "custom"; description?: string }
  | { kind: "client_confirm"; service: number | "custom"; description?: string; contact: string }
  | { kind: "admin_report"; orderId: number }
  | { kind: "admin_price"; orderId: number }
  | { kind: "admin_find" };

const STATE_TTL_MS = 15 * 60 * 1000;

export class StateStore {
  private items = new Map<number, { state: FlowState; expires: number }>();

  get(telegramId: number): FlowState | undefined {
    const item = this.items.get(telegramId);
    if (!item) return undefined;
    if (item.expires < Date.now()) {
      this.items.delete(telegramId);
      return undefined;
    }
    return item.state;
  }

  set(telegramId: number, state: FlowState): void {
    // Не даём карте расти бесконечно, если кто-то начинает и бросает диалоги
    if (this.items.size > 5000) {
      const now = Date.now();
      for (const [id, item] of this.items) if (item.expires < now) this.items.delete(id);
    }
    this.items.set(telegramId, { state, expires: Date.now() + STATE_TTL_MS });
  }

  clear(telegramId: number): void {
    this.items.delete(telegramId);
  }
}

/** Всё, что нужно обработчику, чтобы ответить конкретному человеку. */
export interface Ctx {
  db: Db;
  appUrl: string;
  fromId: number;
  fromName: string;
  fromUsername?: string;
  isAdmin: boolean;
  /** Клиентский аккаунт, к которому подтверждённо привязан этот Telegram */
  user?: BotUser;
  /** Диалог идёт в личке с ботом (а не в группе, куда пришло уведомление) */
  isPrivate: boolean;
  states: StateStore;

  /** Новое сообщение в текущий чат */
  send(text: string, markup?: Markup): Promise<void>;
  /** Новое сообщение в личку человеку (для кнопок из групповых уведомлений) */
  sendPrivate(text: string, markup?: Markup): Promise<boolean>;
  /** Если это нажатие кнопки — правит сообщение с кнопкой, иначе шлёт новое */
  show(text: string, markup?: Markup): Promise<void>;
  /** Ответ на нажатие кнопки (всплывающая подсказка). Безопасно вызывать повторно. */
  toast(text?: string, alert?: boolean): Promise<void>;

  /** Уведомление всем администраторам, кроме нажавшего */
  notifyOtherAdmins(html: string, orderId?: number): Promise<void>;
  /** Уведомление всем администраторам, включая нажавшего */
  notifyAdmins(html: string, orderId?: number): Promise<void>;
  /** Сообщение клиенту в его привязанный Telegram (если он есть) */
  notifyClient(email: string, html: string): Promise<void>;
}
