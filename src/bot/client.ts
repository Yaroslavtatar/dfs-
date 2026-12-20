import { formatDateTime, formatRub, getInvoiceState } from "../lib/orderStatus";
import { cleanInput, cut, esc, orderButtonLabel, orderCard, priceText } from "./format";
import {
  canPayOnline,
  cancelOwnOrder,
  countClientOrders,
  createOrder,
  getActiveService,
  getClientOrder,
  listClientOrders,
  listNotifications,
  listServices,
  markAllRead,
  unlinkUser,
  unreadCount,
  type OrderRow,
} from "./service";
import { BACK_TO_MENU, btn, kb, pagerRow, urlBtn, type Button, type Ctx, type FlowState, type Markup } from "./ui";

const PAGE_SIZE = 6;
const CANCEL_ROW: Button[] = [btn("✖ Отмена", "m:cancel")];

export const cabinetUrl = (ctx: Ctx): string => `${ctx.appUrl}/#/cabinet`;

export function clientMenuRows(ctx: Ctx): Button[][] {
  const unread = ctx.user ? unreadCount(ctx.db, ctx.user.email) : 0;
  return [
    [btn("🛍 Каталог услуг", "c:cat:0"), btn("📦 Мои заказы", "c:my:0")],
    [btn(unread > 0 ? `🔔 Уведомления (${unread})` : "🔔 Уведомления", "c:notes"), btn("👤 Профиль", "c:me")],
    [urlBtn("🌐 Личный кабинет", cabinetUrl(ctx))],
  ];
}

/** Подсказка для тех, у кого Telegram ещё не привязан к аккаунту. */
export async function promptLink(ctx: Ctx): Promise<void> {
  await ctx.show(
    "👋 Это бот студии <b>CRYTEAM</b>.\n\nЧтобы заказывать услуги и следить за заказами, привяжите Telegram к своему аккаунту:\n\n" +
      "1. Войдите в личный кабинет на сайте.\n2. Нажмите «Уведомления в Telegram».\n3. Откройте полученную ссылку — и возвращайтесь сюда.",
    kb([[urlBtn("🌐 Открыть личный кабинет", cabinetUrl(ctx))]])
  );
}

/** Возвращает клиента или показывает подсказку о привязке. */
async function requireUser(ctx: Ctx): Promise<NonNullable<Ctx["user"]> | null> {
  if (ctx.user) return ctx.user;
  await promptLink(ctx);
  return null;
}

/* ------------------------------------------------------------------ */
/* Каталог и оформление                                                */
/* ------------------------------------------------------------------ */

async function showCatalog(ctx: Ctx, page: number): Promise<void> {
  let { rows, total } = listServices(ctx.db, page, PAGE_SIZE);
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  if (page > lastPage) {
    page = lastPage;
    ({ rows, total } = listServices(ctx.db, page, PAGE_SIZE));
  }
  const keyboard: Button[][] = rows.map((s) => {
    const price = s.price > 0 ? `${s.price_type === "price" ? "" : "≈"}${formatRub(s.price)}` : "договорная";
    return [btn(cut(`${s.name} · ${price}`, 60), `c:svc:${s.id}`)];
  });
  const pager = pagerRow("c:cat", page, total, PAGE_SIZE);
  if (pager) keyboard.push(pager);
  keyboard.push([btn("✍️ Индивидуальный проект", "c:custom")]);
  keyboard.push([BACK_TO_MENU]);
  await ctx.show(
    `<b>🛍 Каталог услуг</b>\n${total === 0 ? "Каталог пока пуст — но вы можете описать индивидуальный проект." : "Выберите услугу, чтобы посмотреть описание и заказать:"}`,
    kb(keyboard)
  );
}

async function showService(ctx: Ctx, id: number): Promise<void> {
  const s = getActiveService(ctx.db, id);
  if (!s) {
    await ctx.toast("Услуга больше недоступна", true);
    return;
  }
  const text = [
    `<b>${esc(s.name)}</b>`,
    `🏷 ${esc(s.category)} · ⏱ ${s.delivery_days} дн.`,
    "",
    esc(cut(s.description, 900)),
    "",
    `<b>${s.price_type === "price" ? "Цена" : "Примерный бюджет"}:</b> ${esc(priceText(s.price))}`,
  ].join("\n");
  await ctx.show(text, kb([[btn("🛒 Заказать", `c:buy:${s.id}`)], [btn("« Каталог", "c:cat:0"), BACK_TO_MENU]]));
}

async function promptContact(ctx: Ctx, heading: string): Promise<void> {
  const rows: Button[][] = [];
  if (ctx.fromUsername) rows.push([btn(`💬 Мой Telegram (@${ctx.fromUsername})`, "c:ctg")]);
  rows.push(CANCEL_ROW);
  await ctx.show(`${heading}\n\nКак с вами связаться? Напишите телефон, email или @username:`, kb(rows));
}

async function proceedToConfirm(ctx: Ctx, state: Extract<FlowState, { kind: "client_contact" }>, contact: string): Promise<void> {
  const service = state.service === "custom" ? undefined : getActiveService(ctx.db, state.service);
  if (state.service !== "custom" && !service) {
    ctx.states.clear(ctx.fromId);
    await ctx.send("Эта услуга больше недоступна. Откройте каталог заново: /catalog");
    return;
  }
  ctx.states.set(ctx.fromId, { kind: "client_confirm", service: state.service, description: state.description, contact });

  const lines = [
    "<b>Проверьте заказ</b>",
    "",
    `<b>Услуга:</b> ${esc(service ? service.name : "Индивидуальный проект")}`,
    `<b>Сумма:</b> ${esc(priceText(service ? service.price : 0))}`,
    `<b>Контакт:</b> ${esc(contact)}`,
  ];
  if (state.description) lines.push(`<b>Описание:</b> ${esc(cut(state.description, 500))}`);
  lines.push("", "После оформления мы свяжемся с вами, согласуем детали и договор. Оплата — только после этого.");
  await ctx.show(lines.join("\n"), kb([[btn("✅ Оформить заказ", "c:go")], CANCEL_ROW]));
}

async function placeOrder(ctx: Ctx): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  const state = ctx.states.get(ctx.fromId);
  if (!state || state.kind !== "client_confirm") {
    await ctx.toast("Оформление устарело. Начните заново: /catalog", true);
    return;
  }
  const service = state.service === "custom" ? undefined : getActiveService(ctx.db, state.service);
  if (state.service !== "custom" && !service) {
    ctx.states.clear(ctx.fromId);
    await ctx.toast("Услуга больше недоступна", true);
    return;
  }

  const result = createOrder(ctx.db, user, { service, customDescription: state.description, contact: state.contact });
  ctx.states.clear(ctx.fromId);
  if (result.ok === false) {
    await ctx.toast(result.error, true);
    return;
  }
  const order = result.order;
  await ctx.toast("Заказ оформлен");
  await ctx.show(
    `✅ <b>Заказ #${order.id} оформлен!</b>\n\n<b>Услуга:</b> ${esc(order.service_name)}\n\nМы свяжемся с вами по указанному контакту, согласуем детали и договор. ` +
      `Следить за статусом можно здесь, в боте, и в личном кабинете.`,
    kb([[btn("📦 Открыть заказ", `c:o:${order.id}`)], [BACK_TO_MENU]])
  );

  if (!result.duplicate) {
    await ctx.notifyAdmins(
      `<b>🆕 Новый заказ на CRYTEAM!</b> (через Telegram-бота)\n\n<b>Заказчик:</b> ${esc(order.client_name)} (${esc(order.client_email)})\n` +
        `<b>Контакт для связи:</b> ${esc(state.contact)}\n<b>Услуга:</b> ${esc(order.service_name)}\n` +
        (state.description ? `<b>Описание:</b> ${esc(cut(state.description, 500))}\n` : "") +
        `<b>Сумма счёта:</b> ${esc(priceText(order.price))}\n<b>Статус оплаты:</b> Ожидает (необходим договор)`,
      order.id
    );
  }
}

/* ------------------------------------------------------------------ */
/* Заказы клиента                                                      */
/* ------------------------------------------------------------------ */

async function showMyOrders(ctx: Ctx, page: number): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  let { rows, total } = listClientOrders(ctx.db, user.email, page, PAGE_SIZE);
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  if (page > lastPage) {
    page = lastPage;
    ({ rows, total } = listClientOrders(ctx.db, user.email, page, PAGE_SIZE));
  }
  if (total === 0) {
    await ctx.show("У вас пока нет заказов.", kb([[btn("🛍 Каталог услуг", "c:cat:0")], [BACK_TO_MENU]]));
    return;
  }
  const keyboard: Button[][] = rows.map((o) => [btn(orderButtonLabel(o), `c:o:${o.id}`)]);
  const pager = pagerRow("c:my", page, total, PAGE_SIZE);
  if (pager) keyboard.push(pager);
  keyboard.push([BACK_TO_MENU]);
  await ctx.show(`<b>📦 Мои заказы</b>\nВсего: ${total}`, kb(keyboard));
}

function clientOrderKeyboard(ctx: Ctx, order: OrderRow): Markup {
  const rows: Button[][] = [];
  if (canPayOnline(order)) rows.push([urlBtn("💳 Оплатить на сайте", cabinetUrl(ctx))]);
  if (order.status === "pending" && order.billing_status !== "paid") rows.push([btn("✖ Отменить заказ", `c:xo:${order.id}`)]);
  rows.push([btn("🔄 Обновить", `c:o:${order.id}`), btn("« Мои заказы", "c:my:0")]);
  return kb(rows);
}

function clientOrderText(order: OrderRow): string {
  let text = orderCard(order, { admin: false });
  const invoice = getInvoiceState(order);
  if (invoice === "awaiting_approval") text += "\n\n🔒 Оплата откроется после подтверждения менеджером — мы напишем вам.";
  else if (invoice === "unpaid" && !(order.price > 0)) text += "\n\n💬 Стоимость будет согласована с менеджером.";
  return text;
}

/** mode "send" — отдельным сообщением (для команд), "show" — править текущее. */
async function showOrder(ctx: Ctx, id: number, mode: "show" | "send" = "show"): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  const order = getClientOrder(ctx.db, user.email, id);
  if (!order) {
    await ctx.send(`Заказ #${id} не найден среди ваших заказов.`, kb([[btn("📦 Мои заказы", "c:my:0")]]));
    return;
  }
  if (mode === "send") await ctx.send(clientOrderText(order), clientOrderKeyboard(ctx, order));
  else await ctx.show(clientOrderText(order), clientOrderKeyboard(ctx, order));
}

async function cancelOrder(ctx: Ctx, id: number): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  const result = cancelOwnOrder(ctx.db, user, id);
  if (result.ok === false) {
    await ctx.toast(result.error, true);
    return;
  }
  await ctx.toast("Заказ отменён");
  await showOrder(ctx, id);
  await ctx.notifyAdmins(
    `<b>🚫 Клиент отменил заказ #${id}</b>\n\n<b>Заказчик:</b> ${esc(user.name)} (${esc(user.email)})\n<b>Услуга:</b> ${esc(result.order.service_name)}`,
    id
  );
}

/* ------------------------------------------------------------------ */
/* Уведомления и профиль                                               */
/* ------------------------------------------------------------------ */

async function showNotifications(ctx: Ctx): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  const { rows, unread } = listNotifications(ctx.db, user.email, 8);
  const lines = [`<b>🔔 Уведомления</b>${unread > 0 ? ` · непрочитанных: ${unread}` : ""}`];
  if (rows.length === 0) lines.push("", "Пока ничего нет.");
  for (const n of rows) {
    lines.push("", `${n.read ? "○" : "●"} <b>${esc(cut(n.title, 80))}</b>`, esc(cut(n.message, 220)), `<i>${esc(formatDateTime(n.created_at))}</i>`);
  }
  const keyboard: Button[][] = [];
  if (unread > 0) keyboard.push([btn("✅ Отметить прочитанными", "c:nread")]);
  keyboard.push([BACK_TO_MENU]);
  await ctx.show(lines.join("\n"), kb(keyboard));
}

async function showProfile(ctx: Ctx): Promise<void> {
  const user = await requireUser(ctx);
  if (!user) return;
  const text = [
    "<b>👤 Профиль</b>",
    "",
    `<b>Имя:</b> ${esc(user.name)}`,
    `<b>Email:</b> ${esc(user.email)}`,
    `<b>В студии с:</b> ${esc(formatDateTime(user.created_at))}`,
    `<b>Заказов:</b> ${countClientOrders(ctx.db, user.email)}`,
    `<b>Telegram:</b> привязан ✅`,
    "",
    "Пароль и данные аккаунта меняются в личном кабинете на сайте.",
  ].join("\n");
  await ctx.show(
    text,
    kb([[urlBtn("🌐 Личный кабинет", cabinetUrl(ctx))], [btn("🔕 Отвязать Telegram", "c:unlink")], [BACK_TO_MENU]])
  );
}

/* ------------------------------------------------------------------ */
/* Диспетчеры                                                          */
/* ------------------------------------------------------------------ */

export async function handleClientCallback(ctx: Ctx, parts: string[]): Promise<void> {
  const [action, arg] = parts;
  const id = Number(arg);
  const hasId = Number.isInteger(id) && id > 0;

  switch (action) {
    case "cat":
      if (await requireUser(ctx)) await showCatalog(ctx, Math.max(0, Number(arg) || 0));
      return;
    case "svc":
      if (hasId && (await requireUser(ctx))) await showService(ctx, id);
      return;
    case "buy": {
      if (!hasId || !(await requireUser(ctx))) return;
      const service = getActiveService(ctx.db, id);
      if (!service) return void (await ctx.toast("Услуга больше недоступна", true));
      ctx.states.set(ctx.fromId, { kind: "client_contact", service: id });
      await promptContact(ctx, `🛒 Вы заказываете: <b>${esc(service.name)}</b>`);
      return;
    }
    case "custom":
      if (!(await requireUser(ctx))) return;
      ctx.states.set(ctx.fromId, { kind: "client_custom_desc" });
      await ctx.show("✍️ <b>Индивидуальный проект</b>\n\nОпишите задачу в нескольких предложениях: что нужно сделать, для чего, какие сроки.", kb([CANCEL_ROW]));
      return;
    case "ctg": {
      const state = ctx.states.get(ctx.fromId);
      if (!state || state.kind !== "client_contact" || !ctx.fromUsername) {
        return void (await ctx.toast("Начните оформление заново: /catalog", true));
      }
      await proceedToConfirm(ctx, state, `Telegram: @${ctx.fromUsername}`);
      return;
    }
    case "go":
      await placeOrder(ctx);
      return;

    case "my":
      await showMyOrders(ctx, Math.max(0, Number(arg) || 0));
      return;
    case "o":
      if (hasId) await showOrder(ctx, id);
      return;
    case "xo": {
      if (!hasId || !(await requireUser(ctx))) return;
      await ctx.show(
        `Отменить заказ #${id}? Это действие нельзя будет вернуть кнопкой — потребуется новый заказ.`,
        kb([[btn("✅ Да, отменить", `c:xo2:${id}`), btn("↩️ Нет", `c:o:${id}`)]])
      );
      return;
    }
    case "xo2":
      if (hasId) await cancelOrder(ctx, id);
      return;

    case "notes":
      await showNotifications(ctx);
      return;
    case "nread": {
      const user = await requireUser(ctx);
      if (!user) return;
      markAllRead(ctx.db, user.email);
      await ctx.toast("Отмечено прочитанным");
      await showNotifications(ctx);
      return;
    }

    case "me":
      await showProfile(ctx);
      return;
    case "unlink": {
      if (!(await requireUser(ctx))) return;
      await ctx.show(
        "Отвязать Telegram от аккаунта? Вы перестанете получать уведомления здесь и потеряете доступ к заказам в боте. Привязать снова можно из личного кабинета.",
        kb([[btn("✅ Да, отвязать", "c:unlink2"), btn("↩️ Нет", "c:me")]])
      );
      return;
    }
    case "unlink2": {
      const user = await requireUser(ctx);
      if (!user) return;
      unlinkUser(ctx.db, user.id);
      ctx.user = undefined;
      await ctx.toast("Telegram отвязан");
      await ctx.show("🔕 Telegram отвязан от аккаунта. Чтобы подключить снова, нажмите «Уведомления в Telegram» в личном кабинете.", kb([[urlBtn("🌐 Личный кабинет", cabinetUrl(ctx))]]));
      return;
    }
  }
}

/** true — команда обработана здесь. */
export async function handleClientCommand(ctx: Ctx, cmd: string, args: string): Promise<boolean> {
  switch (cmd) {
    case "catalog":
      if (await requireUser(ctx)) await showCatalog(ctx, 0);
      return true;
    case "my":
    case "orders":
      await showMyOrders(ctx, 0);
      return true;
    case "profile":
      await showProfile(ctx);
      return true;
    case "order": {
      const id = Number(args.replace(/^#/, ""));
      if (!Number.isInteger(id) || id <= 0) {
        await ctx.send("Укажите номер заказа: <code>/order 12</code>");
        return true;
      }
      await showOrder(ctx, id, "send");
      return true;
    }
  }
  return false;
}

/** true — текст принят как ответ в клиентском диалоге. */
export async function handleClientText(ctx: Ctx, state: FlowState, text: string): Promise<boolean> {
  switch (state.kind) {
    case "client_custom_desc": {
      if (!(await requireUser(ctx))) return true;
      const description = cleanInput(text, 1000);
      if (description.length < 10) {
        await ctx.send("Опишите задачу подробнее — хотя бы пару предложений.", kb([CANCEL_ROW]));
        return true;
      }
      const next: FlowState = { kind: "client_contact", service: "custom", description };
      ctx.states.set(ctx.fromId, next);
      await promptContact(ctx, "✍️ <b>Индивидуальный проект</b>");
      return true;
    }
    case "client_contact": {
      if (!(await requireUser(ctx))) return true;
      const contact = cleanInput(text, 200);
      if (contact.length < 3) {
        await ctx.send("Напишите телефон, email или @username, чтобы мы могли с вами связаться.", kb([CANCEL_ROW]));
        return true;
      }
      await proceedToConfirm(ctx, state, contact);
      return true;
    }
    case "client_confirm":
      await ctx.send("Нажмите «Оформить заказ» в сообщении выше или «Отмена».", kb([CANCEL_ROW]));
      return true;
  }
  return false;
}
