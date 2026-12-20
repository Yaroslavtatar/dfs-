import type { Order } from "../types";
import {
  STATUS_META,
  INVOICE_STATE_META,
  formatDateTime,
  formatRub,
  getInvoiceNumber,
  getInvoiceState,
  getOrderProgress,
  type OrderStatus,
} from "../lib/orderStatus";

/** Экранирование для parse_mode: "HTML" — имена, названия услуг и отчёты приходят от пользователей. */
export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function cut(value: string, max: number): string {
  const s = String(value ?? "");
  return s.length > max ? `${s.slice(0, Math.max(0, max - 1))}…` : s;
}

/** Убирает управляющие символы и лишние пробелы из текста, который ввёл пользователь. */
export function cleanInput(value: string, max: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

export const STATUS_EMOJI: Record<OrderStatus, string> = {
  pending: "🕓",
  accepted: "✅",
  in_progress: "🛠",
  testing: "🧪",
  completed: "🏁",
  delivered: "📦",
  cancelled: "❌",
};

export function statusEmoji(status: string): string {
  return STATUS_EMOJI[status as OrderStatus] ?? "•";
}

export function statusLabel(status: string): string {
  return STATUS_META[status as OrderStatus]?.label ?? status;
}

export function progressBar(percent: number): string {
  const p = Math.min(100, Math.max(0, Math.round(percent)));
  const filled = Math.round(p / 10);
  return `${"▰".repeat(filled)}${"▱".repeat(10 - filled)} ${p}%`;
}

export function priceText(price: number): string {
  return price > 0 ? formatRub(price) : "по договорённости";
}

/** Строка заказа для кнопки в списке (до ~60 символов, чтобы не обрезалась в Telegram). */
export function orderButtonLabel(order: Order, withClient = false): string {
  const tail = withClient ? order.client_name : priceText(order.price);
  return cut(`${statusEmoji(order.status)} #${order.id} ${order.service_name} · ${tail}`, 60);
}

export function invoiceLine(order: Order): string {
  const state = getInvoiceState(order);
  return `${INVOICE_STATE_META[state].label}`;
}

export function orderCard(order: Order, opts: { admin: boolean }): string {
  const lines: string[] = [];
  lines.push(`${statusEmoji(order.status)} <b>Заказ #${order.id}</b> · ${esc(order.service_name)}`);
  if (opts.admin) {
    lines.push(`👤 ${esc(order.client_name)} (${esc(order.client_email)})`);
  }
  lines.push("");
  lines.push(`<b>Статус:</b> ${esc(statusLabel(order.status))}`);
  lines.push(progressBar(getOrderProgress(order)));
  lines.push(`<b>Сумма:</b> ${esc(priceText(order.price))}`);
  lines.push(`<b>Счёт ${getInvoiceNumber(order.id)}:</b> ${esc(invoiceLine(order))}`);
  lines.push(`<b>Создан:</b> ${esc(formatDateTime(order.created_at))}`);
  if (order.updated_at && order.updated_at !== order.created_at) {
    lines.push(`<b>Обновлён:</b> ${esc(formatDateTime(order.updated_at))}`);
  }
  if (order.automated_report) {
    lines.push("");
    lines.push(`<i>${esc(cut(order.automated_report, 700))}</i>`);
  }
  return lines.join("\n");
}
