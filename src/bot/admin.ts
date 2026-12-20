import { STATUS_FLOW, STATUS_META, formatRub, getInvoiceState, type OrderStatus } from "../lib/orderStatus";
import { cleanInput, cut, esc, orderButtonLabel, orderCard, statusEmoji, statusLabel } from "./format";
import {
  adjustProgress,
  CODE_BY_STATUS,
  getOrder,
  isAdminFilter,
  listOrders,
  markPaid,
  orderStats,
  parsePrice,
  setPaymentApproval,
  setPrice,
  setReport,
  setStatus,
  STATUS_BY_CODE,
  type AdminFilter,
  type Change,
  type OrderRow,
  type Result,
} from "./service";
import { BACK_TO_MENU, btn, kb, pagerRow, type Button, type Ctx, type FlowState, type Markup } from "./ui";

const PAGE_SIZE = 6;

/** Последний открытый список администратора — чтобы «К списку» возвращал туда же, откуда он пришёл. */
const lastList = new Map<number, { filter: AdminFilter; page: number }>();

const FILTER_TITLES: Record<AdminFilter, string> = {
  new: "🆕 Новые заказы",
  active: "🛠 В работе",
  unpaid: "💳 Ждут оплаты",
  approval: "🔒 Ждут разрешения на оплату",
  all: "📋 Все заказы",
};

const FILTER_CHIPS: [AdminFilter, string][] = [
  ["new", "🆕 Новые"],
  ["active", "🛠 В работе"],
  ["unpaid", "💳 К оплате"],
  ["approval", "🔒 Разрешить"],
  ["all", "📋 Все"],
];

const CANCEL_ROW: Button[] = [btn("✖ Отмена", "m:cancel")];

export function adminMenuRows(): Button[][] {
  return [
    [btn("🆕 Новые заказы", "a:l:new:0"), btn("🛠 В работе", "a:l:active:0")],
    [btn("💳 Ждут оплаты", "a:l:unpaid:0"), btn("🔒 Ждут разрешения", "a:l:approval:0")],
    [btn("📋 Все заказы", "a:l:all:0"), btn("🔍 Найти заказ", "a:find")],
    [btn("📊 Сводка", "a:stats")],
  ];
}

/* ------------------------------------------------------------------ */
/* Экраны                                                              */
/* ------------------------------------------------------------------ */

async function showList(ctx: Ctx, filter: AdminFilter, page: number): Promise<void> {
  let { rows, total } = listOrders(ctx.db, filter, page, PAGE_SIZE);
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  if (page > lastPage) {
    page = lastPage;
    ({ rows, total } = listOrders(ctx.db, filter, page, PAGE_SIZE));
  }
  lastList.set(ctx.fromId, { filter, page });

  const keyboard: Button[][] = rows.map((o) => [btn(orderButtonLabel(o, true), `a:o:${o.id}`)]);
  const pager = pagerRow(`a:l:${filter}`, page, total, PAGE_SIZE);
  if (pager) keyboard.push(pager);
  const chip = ([f, label]: [AdminFilter, string]) => btn(f === filter ? `• ${label}` : label, `a:l:${f}:0`);
  keyboard.push(FILTER_CHIPS.slice(0, 3).map(chip));
  keyboard.push(FILTER_CHIPS.slice(3).map(chip));
  keyboard.push([BACK_TO_MENU]);

  const text = `<b>${FILTER_TITLES[filter]}</b>\nВсего: ${total}${total === 0 ? "\n\nПока пусто." : "\n\nВыберите заказ:"}`;
  await ctx.show(text, kb(keyboard));
}

function orderKeyboard(order: OrderRow): Markup {
  const id = order.id;
  const rows: Button[][] = [];
  const invoice = getInvoiceState(order);

  if (order.status === "pending") {
    rows.push([btn("✅ Принять", `a:acc:${id}`), btn("❌ Отменить", `a:cx:${id}`)]);
  } else if (order.status === "cancelled") {
    rows.push([btn("♻️ Вернуть в работу", `a:ss:${id}:${CODE_BY_STATUS.accepted}`), btn("🔁 Статус", `a:st:${id}`)]);
  } else if (order.status === "completed" || order.status === "delivered") {
    rows.push([btn("🔁 Статус", `a:st:${id}`)]);
  } else {
    rows.push([btn("🔁 Статус", `a:st:${id}`), btn("❌ Отменить", `a:cx:${id}`)]);
  }

  if (order.status === "accepted" || order.status === "in_progress" || order.status === "testing") {
    rows.push([btn("➖ 10%", `a:pg:${id}:d`), btn("➕ 10%", `a:pg:${id}:u`)]);
  }

  if (invoice === "awaiting_approval") {
    rows.push([btn("✅ Разрешить оплату", `a:pay:${id}:allow`), btn("💰 Оплачено вручную", `a:paid:${id}`)]);
  } else if (invoice === "unpaid") {
    rows.push([btn("🔒 Закрыть оплату", `a:pay:${id}:block`), btn("💰 Оплачено вручную", `a:paid:${id}`)]);
  }

  const edit: Button[] = [];
  if (order.billing_status !== "paid") edit.push(btn("💵 Цена", `a:pr:${id}`));
  edit.push(btn("✍️ Отчёт клиенту", `a:rep:${id}`));
  rows.push(edit);

  rows.push([btn("🔄 Обновить", `a:o:${id}`), btn("« К списку", "a:back")]);
  return kb(rows);
}

/** Показывает карточку заказа. false — если заказа нет. */
async function showOrder(ctx: Ctx, id: number, mode: "show" | "send" = "show"): Promise<boolean> {
  const order = getOrder(ctx.db, id);
  if (!order) {
    await ctx.send(`Заказ #${id} не найден.`, kb([[BACK_TO_MENU]]));
    return false;
  }
  const text = orderCard(order, { admin: true });
  if (mode === "send") await ctx.send(text, orderKeyboard(order));
  else await ctx.show(text, orderKeyboard(order));
  return true;
}

async function showStats(ctx: Ctx): Promise<void> {
  const s = orderStats(ctx.db);
  const lines = ["<b>📊 Сводка</b>", "", `Клиентов: ${s.clients}`, "", "<b>Заказы по статусам</b>"];
  let any = false;
  for (const status of [...STATUS_FLOW, "cancelled"] as OrderStatus[]) {
    const n = s.byStatus[status] ?? 0;
    if (n > 0) {
      any = true;
      lines.push(`${statusEmoji(status)} ${esc(statusLabel(status))}: ${n}`);
    }
  }
  if (!any) lines.push("Заказов пока нет.");
  lines.push("");
  lines.push(`💳 Не оплачено: ${s.unpaidCount} на ${esc(formatRub(s.unpaidSum))}`);
  lines.push(`🔒 Ждут разрешения на оплату: ${s.awaitingApproval}`);
  lines.push(`✅ Оплачено: ${s.paidCount} на ${esc(formatRub(s.paidSum))}`);
  await ctx.show(
    lines.join("\n"),
    kb([
      [btn("🆕 Новые", "a:l:new:0"), btn("🔒 Ждут разрешения", "a:l:approval:0")],
      [btn("🔄 Обновить", "a:stats"), BACK_TO_MENU],
    ])
  );
}

/* ------------------------------------------------------------------ */
/* Применение изменения                                                */
/* ------------------------------------------------------------------ */

async function apply(ctx: Ctx, id: number, result: Result<Change>, doneText: string): Promise<boolean> {
  if (result.ok === false) {
    await ctx.toast(result.error, true);
    return false;
  }
  await ctx.toast(doneText);
  await showOrder(ctx, id);
  if (result.warning) await ctx.send(`⚠️ ${esc(result.warning)}`);
  if (result.clientMessage) await ctx.notifyClient(result.order.client_email, result.clientMessage);
  await ctx.notifyOtherAdmins(
    `ℹ️ <b>${esc(ctx.fromName)}</b> · заказ #${id} «${esc(cut(result.order.service_name, 40))}»: ${esc(result.summary)}`,
    id
  );
  return true;
}

/* ------------------------------------------------------------------ */
/* Нажатия кнопок                                                      */
/* ------------------------------------------------------------------ */

export async function handleAdminCallback(ctx: Ctx, parts: string[]): Promise<void> {
  const [action, arg1, arg2] = parts;
  const id = Number(arg1);
  const hasId = Number.isInteger(id) && id > 0;

  // Из группового уведомления можно только открыть карточку — в личку, а не в общий чат
  if (!ctx.isPrivate) {
    if (action !== "on" || !hasId) {
      await ctx.toast("Откройте заказ в личных сообщениях с ботом", true);
      return;
    }
    const order = getOrder(ctx.db, id);
    if (!order) {
      await ctx.toast("Заказ не найден", true);
      return;
    }
    const sent = await ctx.sendPrivate(orderCard(order, { admin: true }), orderKeyboard(order));
    await ctx.toast(sent ? "Карточка отправлена вам в личные сообщения" : "Сначала откройте бота в личных сообщениях и нажмите /start", !sent);
    return;
  }

  switch (action) {
    case "l": {
      if (!isAdminFilter(arg1)) return;
      await showList(ctx, arg1, Math.max(0, Number(arg2) || 0));
      return;
    }
    case "back": {
      const last = lastList.get(ctx.fromId) ?? { filter: "new" as AdminFilter, page: 0 };
      await showList(ctx, last.filter, last.page);
      return;
    }
    case "stats":
      await showStats(ctx);
      return;
    case "find":
      ctx.states.set(ctx.fromId, { kind: "admin_find" });
      await ctx.send("🔍 Введите номер заказа, например <code>12</code>:", kb([CANCEL_ROW]));
      return;
  }

  if (!hasId) {
    await ctx.toast("Некорректный номер заказа", true);
    return;
  }

  switch (action) {
    case "o":
      await showOrder(ctx, id);
      return;
    case "on":
      await showOrder(ctx, id, "send");
      return;

    case "acc": {
      const order = getOrder(ctx.db, id);
      if (!order) return void (await ctx.toast("Заказ не найден", true));
      if (order.status !== "pending") return void (await ctx.toast("Заказ уже не на согласовании", true));
      await apply(ctx, id, setStatus(ctx.db, id, "accepted"), "Заказ принят в работу");
      return;
    }

    case "cx": {
      const order = getOrder(ctx.db, id);
      if (!order) return void (await ctx.toast("Заказ не найден", true));
      const paidNote = order.billing_status === "paid" ? "\n\n⚠️ Заказ уже оплачен — возврат средств нужно оформить вручную." : "";
      await ctx.show(
        `Отменить заказ #${id} «${esc(order.service_name)}»?\nКлиент получит уведомление.${paidNote}`,
        kb([[btn("✅ Да, отменить", `a:cx2:${id}`), btn("↩️ Нет", `a:o:${id}`)]])
      );
      return;
    }
    case "cx2":
      await apply(ctx, id, setStatus(ctx.db, id, "cancelled"), "Заказ отменён");
      return;

    case "st": {
      const order = getOrder(ctx.db, id);
      if (!order) return void (await ctx.toast("Заказ не найден", true));
      const all = Object.keys(STATUS_META) as OrderStatus[];
      const buttons = all.map((s) =>
        s === order.status ? btn(`● ${statusLabel(s)}`, "noop") : btn(`${statusEmoji(s)} ${statusLabel(s)}`, `a:ss:${id}:${CODE_BY_STATUS[s]}`)
      );
      const rows: Button[][] = [];
      for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
      rows.push([btn("↩️ К заказу", `a:o:${id}`)]);
      await ctx.show(`Новый статус для заказа #${id}:`, kb(rows));
      return;
    }
    case "ss": {
      const status = STATUS_BY_CODE[arg2];
      if (!status) return void (await ctx.toast("Неизвестный статус", true));
      await apply(ctx, id, setStatus(ctx.db, id, status), `Статус: ${statusLabel(status)}`);
      return;
    }

    case "pg":
      await apply(ctx, id, adjustProgress(ctx.db, id, arg2 === "u" ? 10 : -10), "Прогресс обновлён");
      return;

    case "pay": {
      const allow = arg2 === "allow";
      await apply(ctx, id, setPaymentApproval(ctx.db, id, allow), allow ? "Оплата разрешена" : "Оплата закрыта");
      return;
    }

    case "paid": {
      const order = getOrder(ctx.db, id);
      if (!order) return void (await ctx.toast("Заказ не найден", true));
      await ctx.show(
        `Подтвердить, что заказ #${id} оплачен вручную (${esc(formatRub(order.price))})?\nОн перейдёт в работу, клиент получит уведомление.`,
        kb([[btn("✅ Да, оплачен", `a:paid2:${id}`), btn("↩️ Нет", `a:o:${id}`)]])
      );
      return;
    }
    case "paid2":
      await apply(ctx, id, markPaid(ctx.db, id), "Оплата подтверждена");
      return;

    case "pr":
      ctx.states.set(ctx.fromId, { kind: "admin_price", orderId: id });
      await ctx.send(`💵 Введите новую цену заказа #${id} в рублях, например <code>25000</code>:`, kb([CANCEL_ROW]));
      return;
    case "rep":
      ctx.states.set(ctx.fromId, { kind: "admin_report", orderId: id });
      await ctx.send(`✍️ Напишите отчёт для клиента по заказу #${id} (до 1000 символов). Он увидит его в кабинете и в Telegram:`, kb([CANCEL_ROW]));
      return;
  }
}

/* ------------------------------------------------------------------ */
/* Команды и текст                                                     */
/* ------------------------------------------------------------------ */

export async function openOrder(ctx: Ctx, id: number): Promise<void> {
  await showOrder(ctx, id, "send");
}

/** true — команда обработана здесь. */
export async function handleAdminCommand(ctx: Ctx, cmd: string, args: string): Promise<boolean> {
  switch (cmd) {
    case "orders":
      await showList(ctx, "new", 0);
      return true;
    case "stats":
      await showStats(ctx);
      return true;
    case "order": {
      const id = Number(args.replace(/^#/, ""));
      if (!Number.isInteger(id) || id <= 0) {
        await ctx.send("Укажите номер заказа: <code>/order 12</code>");
        return true;
      }
      await openOrder(ctx, id);
      return true;
    }
  }
  return false;
}

/** true — текст принят как ответ в админском диалоге. */
export async function handleAdminText(ctx: Ctx, state: FlowState, text: string): Promise<boolean> {
  switch (state.kind) {
    case "admin_report": {
      const report = cleanInput(text, 1000);
      if (!report) {
        await ctx.send("Отчёт пустой. Напишите текст или нажмите «Отмена».", kb([CANCEL_ROW]));
        return true;
      }
      ctx.states.clear(ctx.fromId);
      await apply(ctx, state.orderId, setReport(ctx.db, state.orderId, report), "Отчёт отправлен");
      return true;
    }
    case "admin_price": {
      const price = parsePrice(text);
      if (price === null) {
        await ctx.send("Не понял сумму. Напишите число, например <code>25000</code>.", kb([CANCEL_ROW]));
        return true;
      }
      ctx.states.clear(ctx.fromId);
      await apply(ctx, state.orderId, setPrice(ctx.db, state.orderId, price), "Цена обновлена");
      return true;
    }
    case "admin_find": {
      const id = Number(text.replace(/^#/, ""));
      if (!Number.isInteger(id) || id <= 0) {
        await ctx.send("Введите номер заказа цифрами, например <code>12</code>.", kb([CANCEL_ROW]));
        return true;
      }
      ctx.states.clear(ctx.fromId);
      await openOrder(ctx, id);
      return true;
    }
  }
  return false;
}
