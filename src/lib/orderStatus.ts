import { Order } from "../types";

export type OrderStatus = Order["status"];

export interface StatusMeta {
  /** Подпись для клиента */
  label: string;
  /** Короткое пояснение, что означает этот статус */
  hint: string;
  /** Имя иконки на icons8 (img.icons8.com/fluency) */
  icon: string;
  /** Цветовая группа бейджа */
  tone: "neutral" | "info" | "warning" | "success" | "danger";
}

export const STATUS_META: Record<OrderStatus, StatusMeta> = {
  pending: {
    label: "На согласовании",
    hint: "Мы изучаем заявку и согласуем детали и сроки.",
    icon: "clock",
    tone: "warning",
  },
  accepted: {
    label: "Принят в работу",
    hint: "Заказ подтверждён, команда готовится к старту.",
    icon: "ok",
    tone: "info",
  },
  in_progress: {
    label: "В разработке",
    hint: "Идёт разработка. Прогресс обновляется в кабинете.",
    icon: "source-code",
    tone: "info",
  },
  testing: {
    label: "Тестирование",
    hint: "Проверяем работу и исправляем найденные ошибки.",
    icon: "bug",
    tone: "info",
  },
  completed: {
    label: "Завершён",
    hint: "Работы выполнены, идёт подготовка к передаче.",
    icon: "checked",
    tone: "success",
  },
  delivered: {
    label: "Передан клиенту",
    hint: "Проект сдан, доступы и материалы переданы.",
    icon: "delivery",
    tone: "success",
  },
  cancelled: {
    label: "Отменён",
    hint: "Заказ отменён или заморожен.",
    icon: "cancel",
    tone: "danger",
  },
};

/** Этапы «нормального» пути заказа, по порядку. Отменённый заказ в цепочку не входит. */
export const STATUS_FLOW: OrderStatus[] = [
  "pending",
  "accepted",
  "in_progress",
  "testing",
  "completed",
  "delivered",
];

export function getStatusMeta(status: string): StatusMeta {
  return (
    STATUS_META[status as OrderStatus] ?? {
      label: status || "Неизвестно",
      hint: "",
      icon: "info",
      tone: "neutral",
    }
  );
}

/** Индекс текущего этапа в цепочке; для отменённого и неизвестного статуса -1. */
export function getStatusStep(status: string): number {
  return STATUS_FLOW.indexOf(status as OrderStatus);
}

/**
 * Прогресс для полосы: берём значение из заказа, но не даём ему выходить за 0–100
 * и подтягиваем к 100 для сданных проектов, чтобы полоса не выглядела «недоделанной».
 */
export function getOrderProgress(order: Pick<Order, "status" | "progress">): number {
  if (order.status === "completed" || order.status === "delivered") return 100;
  const value = Number(order.progress);
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Постоянный номер счёта: зависит только от номера заказа, поэтому не меняется между открытиями. */
export function getInvoiceNumber(orderId: number): string {
  return `CRY-${String(orderId).padStart(5, "0")}`;
}

export function formatRub(value: number): string {
  return `${(value || 0).toLocaleString("ru-RU")} ₽`;
}

function parseDbDate(value: string | undefined): Date | null {
  if (!value) return null;
  // SQLite отдаёт "YYYY-MM-DD HH:MM:SS" без часового пояса (это UTC) — приводим к ISO, чтобы дата не «плавала».
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value.replace(" ", "T") + "Z" : value;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | undefined): string {
  const d = parseDbDate(value);
  return d ? d.toLocaleDateString("ru-RU") : "—";
}

export function formatDateTime(value: string | undefined): string {
  const d = parseDbDate(value);
  return d ? `${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}` : "—";
}

export type InvoiceState = "paid" | "awaiting_approval" | "unpaid" | "cancelled";

export function getInvoiceState(order: Order): InvoiceState {
  if (order.billing_status === "paid") return "paid";
  if (order.status === "cancelled") return "cancelled";
  if (order.requires_payment_approval === 1 && order.is_payment_approved !== 1) return "awaiting_approval";
  return "unpaid";
}

export const INVOICE_STATE_META: Record<InvoiceState, { label: string; tone: StatusMeta["tone"]; icon: string }> = {
  paid: { label: "Оплачен", tone: "success", icon: "checked" },
  unpaid: { label: "Ожидает оплаты", tone: "warning", icon: "clock" },
  awaiting_approval: { label: "Ждёт разрешения на оплату", tone: "neutral", icon: "hourglass" },
  cancelled: { label: "Аннулирован", tone: "danger", icon: "cancel" },
};
