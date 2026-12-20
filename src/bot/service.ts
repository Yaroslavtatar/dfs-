import crypto from "crypto";
import type Database from "better-sqlite3";
import type { Order, Service } from "../types";
import { STATUS_META, getInvoiceState, formatRub, type OrderStatus } from "../lib/orderStatus";
import { esc, statusLabel } from "./format";

export type Db = Database.Database;

/** Строка таблицы orders целиком (в типе Order нет служебных колонок оплаты). */
export type OrderRow = Order & {
  requires_payment_approval?: number | null;
  is_payment_approved?: number | null;
};

export interface BotUser {
  id: number;
  email: string;
  name: string;
  role: string;
  created_at: string;
}

export type Fail = { ok: false; error: string };
export type Result<T = unknown> = ({ ok: true } & T) | Fail;

/** Итог изменения заказа администратором: что показать, что отправить клиенту. */
export interface Change {
  order: OrderRow;
  /** Короткая сводка для остальных администраторов */
  summary: string;
  /** HTML-сообщение клиенту в Telegram (если оно вообще нужно) */
  clientMessage?: string;
  warning?: string;
}

const fail = (error: string): Fail => ({ ok: false, error });

/* ------------------------------------------------------------------ */
/* Схема                                                               */
/* ------------------------------------------------------------------ */

export function ensureBotSchema(db: Db): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS telegram_link_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  // 1 — привязка подтверждена одноразовой ссылкой из личного кабинета.
  // Старые привязки (по голому user id в /start) остаются только для уведомлений, но не дают доступа к управлению.
  try {
    db.exec("ALTER TABLE users ADD COLUMN telegram_link_verified INTEGER NOT NULL DEFAULT 0;");
  } catch (e: any) {
    if (!String(e?.message).includes("duplicate column name")) throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Привязка Telegram-аккаунта                                          */
/* ------------------------------------------------------------------ */

const LINK_TTL_MS = 15 * 60 * 1000;

export function createLinkToken(db: Db, userId: number): string {
  db.prepare("DELETE FROM telegram_link_tokens WHERE user_id = ? OR expires_at < ?").run(userId, new Date().toISOString());
  const token = crypto.randomBytes(16).toString("hex");
  db.prepare("INSERT INTO telegram_link_tokens (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    new Date(Date.now() + LINK_TTL_MS).toISOString()
  );
  return token;
}

export function consumeLinkToken(db: Db, token: string, chatId: number): BotUser | null {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const run = db.transaction((): BotUser | null => {
    const row = db.prepare("SELECT user_id, expires_at FROM telegram_link_tokens WHERE token = ?").get(token) as
      | { user_id: number; expires_at: string }
      | undefined;
    if (!row) return null;
    db.prepare("DELETE FROM telegram_link_tokens WHERE token = ?").run(token);
    if (new Date(row.expires_at).getTime() < Date.now()) return null;

    // Один чат — один аккаунт: снимаем этот чат со всех остальных учёток
    db.prepare("UPDATE users SET telegram_client_chat_id = NULL, telegram_link_verified = 0 WHERE telegram_client_chat_id = ? AND id != ?").run(
      String(chatId),
      row.user_id
    );
    db.prepare("UPDATE users SET telegram_client_chat_id = ?, telegram_link_verified = 1 WHERE id = ?").run(String(chatId), row.user_id);
    return (db.prepare("SELECT id, email, name, role, created_at FROM users WHERE id = ?").get(row.user_id) as BotUser) ?? null;
  });
  return run();
}

export function unlinkUser(db: Db, userId: number): void {
  db.prepare("UPDATE users SET telegram_client_chat_id = NULL, telegram_link_verified = 0 WHERE id = ?").run(userId);
}

/** Клиент по Telegram-id. Только подтверждённые привязки: старые (без токена) управлять заказами не могут. */
export function getUserByTelegram(db: Db, telegramId: number): BotUser | undefined {
  return db
    .prepare(
      "SELECT id, email, name, role, created_at FROM users WHERE telegram_client_chat_id = ? AND telegram_link_verified = 1 LIMIT 1"
    )
    .get(String(telegramId)) as BotUser | undefined;
}

export function getChatIdByEmail(db: Db, email: string): string | null {
  const row = db.prepare("SELECT telegram_client_chat_id AS chat FROM users WHERE email = ?").get(email) as { chat: string | null } | undefined;
  return row?.chat || null;
}

/* ------------------------------------------------------------------ */
/* Чтение                                                              */
/* ------------------------------------------------------------------ */

export type AdminFilter = "new" | "active" | "unpaid" | "approval" | "all";

// Только константы: значение фильтра из callback_data никогда не попадает в SQL как текст
const FILTER_SQL: Record<AdminFilter, string> = {
  new: "status = 'pending'",
  active: "status IN ('accepted', 'in_progress', 'testing')",
  unpaid: "billing_status != 'paid' AND status != 'cancelled'",
  approval: "billing_status != 'paid' AND status != 'cancelled' AND requires_payment_approval = 1 AND IFNULL(is_payment_approved, 0) != 1",
  all: "1 = 1",
};

export const ADMIN_FILTERS = Object.keys(FILTER_SQL) as AdminFilter[];

export function isAdminFilter(value: string): value is AdminFilter {
  return value in FILTER_SQL;
}

export function getOrder(db: Db, id: number): OrderRow | undefined {
  return db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as OrderRow | undefined;
}

export function listOrders(db: Db, filter: AdminFilter, page: number, pageSize: number): { rows: OrderRow[]; total: number } {
  const where = FILTER_SQL[filter];
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE ${where}`).get() as { c: number }).c;
  const rows = db
    .prepare(`SELECT * FROM orders WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(pageSize, page * pageSize) as OrderRow[];
  return { rows, total };
}

export function listClientOrders(db: Db, email: string, page: number, pageSize: number): { rows: OrderRow[]; total: number } {
  const total = (db.prepare("SELECT COUNT(*) AS c FROM orders WHERE client_email = ?").get(email) as { c: number }).c;
  const rows = db
    .prepare("SELECT * FROM orders WHERE client_email = ? ORDER BY id DESC LIMIT ? OFFSET ?")
    .all(email, pageSize, page * pageSize) as OrderRow[];
  return { rows, total };
}

export function getClientOrder(db: Db, email: string, id: number): OrderRow | undefined {
  return db.prepare("SELECT * FROM orders WHERE id = ? AND client_email = ?").get(id, email) as OrderRow | undefined;
}

export function listServices(db: Db, page: number, pageSize: number): { rows: Service[]; total: number } {
  const total = (db.prepare("SELECT COUNT(*) AS c FROM services WHERE is_active = 1").get() as { c: number }).c;
  const rows = db
    .prepare("SELECT * FROM services WHERE is_active = 1 ORDER BY id DESC LIMIT ? OFFSET ?")
    .all(pageSize, page * pageSize) as Service[];
  return { rows, total };
}

export function getActiveService(db: Db, id: number): Service | undefined {
  return db.prepare("SELECT * FROM services WHERE id = ? AND is_active = 1").get(id) as Service | undefined;
}

export interface Stats {
  byStatus: Record<string, number>;
  unpaidCount: number;
  unpaidSum: number;
  paidCount: number;
  paidSum: number;
  awaitingApproval: number;
  clients: number;
}

export function orderStats(db: Db): Stats {
  const byStatus: Record<string, number> = {};
  for (const r of db.prepare("SELECT status, COUNT(*) AS c FROM orders GROUP BY status").all() as { status: string; c: number }[]) {
    byStatus[r.status] = r.c;
  }
  const unpaid = db
    .prepare("SELECT COUNT(*) AS c, IFNULL(SUM(price), 0) AS s FROM orders WHERE billing_status != 'paid' AND status != 'cancelled'")
    .get() as { c: number; s: number };
  const paid = db.prepare("SELECT COUNT(*) AS c, IFNULL(SUM(price), 0) AS s FROM orders WHERE billing_status = 'paid'").get() as {
    c: number;
    s: number;
  };
  const awaiting = (db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE ${FILTER_SQL.approval}`).get() as { c: number }).c;
  const clients = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'client'").get() as { c: number }).c;
  return {
    byStatus,
    unpaidCount: unpaid.c,
    unpaidSum: unpaid.s,
    paidCount: paid.c,
    paidSum: paid.s,
    awaitingApproval: awaiting,
    clients,
  };
}

/* ------------------------------------------------------------------ */
/* Администратор: изменение заказов                                    */
/* ------------------------------------------------------------------ */

/** Короткие коды статусов для callback_data (лимит Telegram — 64 байта). */
export const STATUS_BY_CODE: Record<string, OrderStatus> = {
  p: "pending",
  a: "accepted",
  i: "in_progress",
  t: "testing",
  c: "completed",
  d: "delivered",
  x: "cancelled",
};
export const CODE_BY_STATUS = Object.fromEntries(Object.entries(STATUS_BY_CODE).map(([code, status]) => [status, code])) as Record<
  OrderStatus,
  string
>;

function addNotification(db: Db, email: string, title: string, message: string): void {
  db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)").run(email, title, message);
}

function defaultReport(status: OrderStatus, progress: number): string {
  switch (status) {
    case "in_progress":
      return `Разработка идет полным ходом (Прогресс: ${progress}%).`;
    case "completed":
      return "Разработка успешно завершена в полном объеме! Проект готов (Прогресс: 100%).";
    case "cancelled":
      return "Проект заморожен или отменен.";
    default:
      return `${STATUS_META[status].label}. ${STATUS_META[status].hint}`;
  }
}

export function setStatus(db: Db, id: number, status: string): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (!(status in STATUS_META)) return fail("Неизвестный статус");
  if (order.status === status) return fail("Заказ уже в этом статусе");

  const target = status as OrderStatus;
  const progress = target === "completed" || target === "delivered" ? 100 : order.progress;
  const report = defaultReport(target, progress);

  db.prepare("UPDATE orders SET status = ?, progress = ?, automated_report = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
    target,
    progress,
    report,
    id
  );
  addNotification(
    db,
    order.client_email,
    "Обновление статуса проекта!",
    `Статус вашего проекта "${order.service_name}" изменен на: [${statusLabel(target)}]. Ознакомьтесь с отчетом в кабинете.`
  );

  return {
    ok: true,
    order: getOrder(db, id)!,
    summary: `статус: ${statusLabel(order.status)} → ${statusLabel(target)}`,
    clientMessage:
      `<b>🔄 Статус заказа обновлён (#${id})</b>\n\n<b>Проект:</b> ${esc(order.service_name)}\n<b>Новый этап:</b> ${esc(statusLabel(target))}\n\n` +
      `<i>${esc(report)}</i>\n\nПодробности — в личном кабинете.`,
    warning:
      target === "cancelled" && order.billing_status === "paid"
        ? "Заказ уже оплачен: возврат средств нужно оформить вручную."
        : undefined,
  };
}

export function adjustProgress(db: Db, id: number, delta: number): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (order.status === "cancelled" || order.status === "completed" || order.status === "delivered") {
    return fail("Для этого статуса прогресс не меняется — сначала смените статус");
  }
  const next = Math.min(100, Math.max(0, Math.round(Number(order.progress) || 0) + delta));
  if (next === order.progress) return fail(next === 100 ? "Прогресс уже 100%" : "Прогресс уже 0%");
  db.prepare("UPDATE orders SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(next, id);
  // Клиенту не пишем на каждое нажатие: прогресс он увидит в кабинете, а о статусе и отчёте узнает отдельно
  return { ok: true, order: getOrder(db, id)!, summary: `прогресс: ${order.progress}% → ${next}%` };
}

export function setPaymentApproval(db: Db, id: number, allow: boolean): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (order.billing_status === "paid") return fail("Заказ уже оплачен");
  if (order.status === "cancelled") return fail("Заказ отменён — оплата недоступна");

  if (allow) {
    db.prepare("UPDATE orders SET requires_payment_approval = 1, is_payment_approved = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    addNotification(
      db,
      order.client_email,
      "Оплата разрешена",
      `По проекту "${order.service_name}" можно оплатить счёт ${formatRub(order.price)} в личном кабинете.`
    );
    return {
      ok: true,
      order: getOrder(db, id)!,
      summary: "оплата разрешена",
      clientMessage:
        `<b>💳 Оплата разрешена (заказ #${id})</b>\n\n<b>Проект:</b> ${esc(order.service_name)}\n<b>К оплате:</b> ${esc(formatRub(order.price))}\n\n` +
        `Оплатить счёт можно в личном кабинете.`,
    };
  }

  db.prepare("UPDATE orders SET requires_payment_approval = 1, is_payment_approved = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
  return { ok: true, order: getOrder(db, id)!, summary: "оплата закрыта до подтверждения" };
}

export function markPaid(db: Db, id: number): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (order.billing_status === "paid") return fail("Заказ уже оплачен");
  if (order.status === "cancelled") return fail("Заказ отменён");
  if (!(order.price > 0)) return fail("Сначала укажите цену заказа");

  const startsWork = order.status === "pending" || order.status === "accepted";
  const nextStatus: OrderStatus = startsWork ? "in_progress" : (order.status as OrderStatus);
  const nextProgress = startsWork ? Math.max(10, Number(order.progress) || 0) : order.progress;
  const report = startsWork ? "Оплата подтверждена администратором. Заказ передан в разработку." : order.automated_report;

  db.prepare(
    "UPDATE orders SET billing_status = 'paid', status = ?, progress = ?, automated_report = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(nextStatus, nextProgress, report, id);
  addNotification(
    db,
    order.client_email,
    "Оплата подтверждена",
    `Оплата за услугу "${order.service_name}" в размере ${formatRub(order.price)} подтверждена. Проект передан разработчикам CRYTEAM!`
  );

  return {
    ok: true,
    order: getOrder(db, id)!,
    summary: "оплата подтверждена вручную",
    clientMessage:
      `<b>✅ Оплата подтверждена (заказ #${id})</b>\n\n<b>Проект:</b> ${esc(order.service_name)}\n<b>Сумма:</b> ${esc(formatRub(order.price))}\n\n` +
      `Спасибо! Проект передан разработчикам CRYTEAM.`,
  };
}

export function parsePrice(text: string): number | null {
  const normalized = text.replace(/[\s\u00A0₽рРrубRUB.]+$/gi, "").replace(/[\s\u00A0]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 && value <= 10_000_000 ? value : null;
}

export function setPrice(db: Db, id: number, price: number): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (order.billing_status === "paid") return fail("Заказ уже оплачен — цену менять нельзя");
  if (order.price === price) return fail("Такая цена уже указана");

  db.prepare("UPDATE orders SET price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(price, id);
  addNotification(
    db,
    order.client_email,
    "Стоимость заказа обновлена",
    `Стоимость проекта "${order.service_name}" — ${formatRub(price)}. Счёт доступен в личном кабинете.`
  );
  return {
    ok: true,
    order: getOrder(db, id)!,
    summary: `цена: ${formatRub(order.price)} → ${formatRub(price)}`,
    clientMessage:
      `<b>💵 Стоимость заказа обновлена (#${id})</b>\n\n<b>Проект:</b> ${esc(order.service_name)}\n<b>Сумма:</b> ${esc(formatRub(price))}\n\n` +
      `Счёт доступен в личном кабинете.`,
  };
}

export function setReport(db: Db, id: number, text: string): Result<Change> {
  const order = getOrder(db, id);
  if (!order) return fail("Заказ не найден");
  if (!text) return fail("Пустой отчёт");

  db.prepare("UPDATE orders SET automated_report = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(text, id);
  addNotification(db, order.client_email, "Новый отчёт по проекту", `По проекту "${order.service_name}" опубликован отчёт: ${text}`);
  return {
    ok: true,
    order: getOrder(db, id)!,
    summary: "отправлен отчёт клиенту",
    clientMessage: `<b>📝 Отчёт по проекту (#${id})</b>\n\n<b>Проект:</b> ${esc(order.service_name)}\n\n<i>${esc(text)}</i>`,
  };
}

/* ------------------------------------------------------------------ */
/* Клиент                                                              */
/* ------------------------------------------------------------------ */

export const CUSTOM_ORDER_NAME = "Кастомный проект (Индивидуально)";

export function createOrder(
  db: Db,
  user: BotUser,
  input: { service?: Service; customDescription?: string; contact: string }
): Result<{ order: OrderRow; duplicate: boolean }> {
  const name = input.service ? input.service.name : CUSTOM_ORDER_NAME;
  const price = input.service ? Number(input.service.price) : 0;
  const serviceId = input.service ? input.service.id : null;

  // Двойное нажатие «Оформить» не должно плодить заказы
  const recent = db
    .prepare("SELECT * FROM orders WHERE client_email = ? AND service_name = ? AND created_at >= datetime('now', '-30 seconds') ORDER BY id DESC LIMIT 1")
    .get(user.email, name) as OrderRow | undefined;
  if (recent) return { ok: true, order: recent, duplicate: true };

  const lastHour = (
    db.prepare("SELECT COUNT(*) AS c FROM orders WHERE client_email = ? AND created_at >= datetime('now', '-1 hour')").get(user.email) as {
      c: number;
    }
  ).c;
  if (lastHour >= 5) return fail("Слишком много заказов за последний час. Попробуйте позже или напишите нам напрямую.");

  const report =
    `Заказ создан. Ожидается подписание договора и согласование деталей.\nСвязь с клиентом: ${input.contact || "Не указан"}\n` +
    (input.customDescription ? `Описание проекта: ${input.customDescription}\n` : "") +
    `Ожидается оплата счета на сумму ${price.toLocaleString("ru-RU")} руб.`;

  const result = db
    .prepare(
      `INSERT INTO orders (client_email, client_name, service_id, service_name, price, status, progress, automated_report, billing_status)
       VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, 'unpaid')`
    )
    .run(user.email, user.name, serviceId, name, price, report);

  addNotification(
    db,
    user.email,
    "Заказ оформлен (Запрос на связь)",
    `Вы успешно запросили разработку услуги "${name}". Мы свяжемся с вами по указанному контакту для составления договора. Для начала работы произведите оплату счета в личном кабинете после заключения договора.`
  );

  return { ok: true, order: getOrder(db, Number(result.lastInsertRowid))!, duplicate: false };
}

export function cancelOwnOrder(db: Db, user: BotUser, id: number): Result<{ order: OrderRow }> {
  const order = getClientOrder(db, user.email, id);
  if (!order) return fail("Заказ не найден");
  if (order.status !== "pending" || order.billing_status === "paid") {
    return fail("Отменить можно только заказ на согласовании, который ещё не оплачен. Напишите нам — поможем.");
  }
  db.prepare("UPDATE orders SET status = 'cancelled', automated_report = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
    "Заказ отменён клиентом.",
    id
  );
  addNotification(db, user.email, "Заказ отменён", `Вы отменили заказ #${id} на услугу "${order.service_name}".`);
  return { ok: true, order: getOrder(db, id)! };
}

export function canPayOnline(order: OrderRow): boolean {
  return order.price > 0 && getInvoiceState(order) === "unpaid";
}

export interface NotificationRow {
  id: number;
  title: string;
  message: string;
  read: number;
  created_at: string;
}

export function listNotifications(db: Db, email: string, limit: number): { rows: NotificationRow[]; unread: number } {
  const rows = db
    .prepare("SELECT id, title, message, read, created_at FROM notifications WHERE user_email = ? ORDER BY id DESC LIMIT ?")
    .all(email, limit) as NotificationRow[];
  return { rows, unread: unreadCount(db, email) };
}

export function unreadCount(db: Db, email: string): number {
  return (db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_email = ? AND read = 0").get(email) as { c: number }).c;
}

export function markAllRead(db: Db, email: string): void {
  db.prepare("UPDATE notifications SET read = 1 WHERE user_email = ? AND read = 0").run(email);
}

export function countClientOrders(db: Db, email: string): number {
  return (db.prepare("SELECT COUNT(*) AS c FROM orders WHERE client_email = ?").get(email) as { c: number }).c;
}
