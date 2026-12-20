import TelegramBot from "node-telegram-bot-api";
import { adminMenuRows, handleAdminCallback, handleAdminCommand, handleAdminText, openOrder } from "./admin";
import { cabinetUrl, clientMenuRows, handleClientCallback, handleClientCommand, handleClientText, promptLink } from "./client";
import { esc } from "./format";
import { consumeLinkToken, createLinkToken, getChatIdByEmail, getUserByTelegram, type Db } from "./service";
import { BACK_TO_MENU, btn, kb, StateStore, urlBtn, type Button, type Ctx, type Markup } from "./ui";

export interface TelegramBotController {
  /** Приводит бота в соответствие с настройками (запуск / перезапуск / остановка). Можно вызывать сколько угодно раз. */
  sync(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  /** Ссылка вида https://t.me/<bot>?start=<одноразовый токен> для привязки аккаунта. null — бот не запущен. */
  createLinkFor(userId: number): Promise<string | null>;
  /** Уведомление администраторам. false — бот не запущен, отправлять нужно другим способом. */
  notifyAdmins(html: string, opts?: { orderId?: number }): Promise<boolean>;
}

const HTML = { parse_mode: "HTML" as const, disable_web_page_preview: true };

const CLIENT_COMMANDS = [
  { command: "menu", description: "Главное меню" },
  { command: "catalog", description: "Каталог услуг" },
  { command: "my", description: "Мои заказы" },
  { command: "profile", description: "Профиль" },
  { command: "cancel", description: "Отменить текущее действие" },
];
const ADMIN_COMMANDS = [
  { command: "menu", description: "Главное меню" },
  { command: "orders", description: "Новые заказы" },
  { command: "order", description: "Открыть заказ по номеру" },
  { command: "stats", description: "Сводка" },
  ...CLIENT_COMMANDS.filter((c) => c.command !== "menu"),
];

function log(message: string): void {
  console.log(`[telegram-bot] ${message}`);
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Telegram отказывается принимать кнопки-ссылки на localhost и IP, поэтому берём только настоящий публичный адрес. */
function resolveAppUrl(): string {
  const fallback = "https://cryteam.ru";
  try {
    const url = new URL((process.env.APP_URL || "").trim());
    const host = url.hostname;
    const looksPublic =
      (url.protocol === "https:" || url.protocol === "http:") &&
      host.includes(".") &&
      !/^\d+\.\d+\.\d+\.\d+$/.test(host) &&
      host !== "localhost" &&
      !host.endsWith(".local");
    return looksPublic ? url.origin : fallback;
  } catch {
    return fallback;
  }
}

function normalizeBase(raw: string): string {
  let base = raw.trim() || "https://api.telegram.org";
  if (!/^https?:\/\//.test(base)) base = `https://${base}`;
  return base.replace(/\/+$/, "");
}

export function createTelegramBot(db: Db): TelegramBotController {
  let bot: TelegramBot | null = null;
  let signature = "";
  let username: string | null = null;
  let commandsKey = "";
  let lastPollingLog = 0;
  const states = new StateStore();

  const setting = (key: string): string =>
    ((db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined)?.value ?? "").trim();

  /** Кто может управлять заказами: список из настроек + личный чат, указанный как «чат администратора». */
  function adminIds(): Set<number> {
    const ids = new Set<number>();
    for (const part of setting("telegram_admin_ids").split(/[\s,;]+/)) {
      const n = Number(part);
      if (Number.isInteger(n) && n > 0) ids.add(n);
    }
    const chat = Number(setting("telegram_chat_id"));
    if (Number.isInteger(chat) && chat > 0) ids.add(chat);
    return ids;
  }

  /** Куда слать уведомления: чат/канал из настроек (в том числе группа) и личка каждого администратора. */
  function notifyTargets(): string[] {
    const targets = new Set<string>();
    const chat = setting("telegram_chat_id");
    if (chat) targets.add(chat);
    for (const id of adminIds()) targets.add(String(id));
    return [...targets];
  }

  async function sendToAdmins(html: string, orderId?: number, exceptId?: number): Promise<boolean> {
    const instance = bot;
    if (!instance) return false;
    const markup = orderId ? kb([[btn(`📂 Открыть заказ #${orderId}`, `a:on:${orderId}`)]]) : undefined;
    const targets = notifyTargets().filter((t) => t !== String(exceptId));
    await Promise.all(
      targets.map(async (target) => {
        try {
          await instance.sendMessage(target, html, { ...HTML, reply_markup: markup });
        } catch (e) {
          log(`не удалось отправить уведомление в ${target}: ${errText(e)}`);
        }
      })
    );
    return true;
  }

  async function sendToClient(email: string, html: string): Promise<void> {
    const instance = bot;
    const chat = getChatIdByEmail(db, email);
    if (!instance || !chat) return;
    try {
      await instance.sendMessage(chat, html, {
        ...HTML,
        reply_markup: kb([[urlBtn("🌐 Личный кабинет", `${resolveAppUrl()}/#/cabinet`)]]),
      });
    } catch (e) {
      log(`не удалось написать клиенту ${email}: ${errText(e)}`);
    }
  }

  function makeCtx(instance: TelegramBot, from: TelegramBot.User, chat: TelegramBot.Chat, messageId?: number, queryId?: string): Ctx {
    const isPrivate = chat.type === "private";
    let answered = false;

    const ctx: Ctx = {
      db,
      appUrl: resolveAppUrl(),
      fromId: from.id,
      fromName: [from.first_name, from.last_name].filter(Boolean).join(" ") || from.username || String(from.id),
      fromUsername: from.username,
      isAdmin: adminIds().has(from.id),
      user: getUserByTelegram(db, from.id),
      isPrivate,
      states,

      async send(text, markup) {
        await instance.sendMessage(chat.id, text, { ...HTML, reply_markup: markup });
      },
      async sendPrivate(text, markup) {
        try {
          await instance.sendMessage(from.id, text, { ...HTML, reply_markup: markup });
          return true;
        } catch (e) {
          log(`не удалось написать ${from.id} в личку: ${errText(e)}`);
          return false;
        }
      },
      async show(text, markup) {
        if (messageId) {
          try {
            await instance.editMessageText(text, { ...HTML, chat_id: chat.id, message_id: messageId, reply_markup: markup });
            return;
          } catch (e) {
            if (errText(e).includes("message is not modified")) return;
            // Сообщение могли удалить или оно слишком старое — просто отправим новое
          }
        }
        await instance.sendMessage(chat.id, text, { ...HTML, reply_markup: markup });
      },
      async toast(text, alert) {
        if (!queryId) {
          // Не нажатие кнопки, а обычное сообщение: ошибки показываем текстом
          if (alert && text) await instance.sendMessage(chat.id, `⚠️ ${esc(text)}`, HTML).catch(() => undefined);
          return;
        }
        if (answered) return;
        answered = true;
        await instance.answerCallbackQuery(queryId, { text, show_alert: !!alert }).catch(() => undefined);
      },

      notifyOtherAdmins: async (html, orderId) => void (await sendToAdmins(html, orderId, from.id)),
      notifyAdmins: async (html, orderId) => void (await sendToAdmins(html, orderId)),
      notifyClient: (email, html) => sendToClient(email, html),
    };
    return ctx;
  }

  /* ---------------------------- Меню ---------------------------- */

  async function showMenu(ctx: Ctx): Promise<void> {
    const rows: Button[][] = [];
    let title: string;
    if (ctx.isAdmin) {
      title = "🛠 <b>Панель управления CRYTEAM</b>\nЗаказы, оплаты и статусы — прямо отсюда.";
      rows.push(...adminMenuRows());
      if (ctx.user) rows.push(...clientMenuRows(ctx));
      else rows.push([urlBtn("🌐 Сайт", cabinetUrl(ctx))]);
    } else if (ctx.user) {
      title = `👋 <b>${esc(ctx.user.name)}</b>, это бот студии CRYTEAM.\nЧем помочь?`;
      rows.push(...clientMenuRows(ctx));
    } else {
      await promptLink(ctx);
      return;
    }
    await ctx.show(title, kb(rows));
  }

  async function showHelp(ctx: Ctx): Promise<void> {
    const lines = [
      "<b>Команды</b>",
      "/menu — главное меню",
      "/catalog — каталог услуг",
      "/my — мои заказы",
      "/profile — профиль",
      "/cancel — отменить текущее действие",
    ];
    if (ctx.isAdmin) lines.push("", "<b>Для администратора</b>", "/orders — новые заказы", "/order 12 — открыть заказ по номеру", "/stats — сводка", "Можно просто прислать номер заказа.");
    await ctx.send(lines.join("\n"), kb([[BACK_TO_MENU]]));
  }

  /* --------------------------- Привязка --------------------------- */

  async function linkAccount(ctx: Ctx, token: string): Promise<void> {
    if (!ctx.isPrivate) return;
    const user = consumeLinkToken(db, token, ctx.fromId);
    if (!user) {
      await ctx.send(
        "⚠️ Ссылка устарела или недействительна. Откройте личный кабинет и нажмите «Уведомления в Telegram» ещё раз.",
        kb([[urlBtn("🌐 Личный кабинет", cabinetUrl(ctx))]])
      );
      return;
    }
    ctx.user = user;
    await ctx.send(`✅ <b>Аккаунт привязан!</b>\n\n${esc(user.name)} (${esc(user.email)})\nТеперь вы получаете уведомления о заказах и можете управлять ими здесь.`);
    await showMenu(ctx);
  }

  /* ---------------------------- Входящие ---------------------------- */

  async function onCommand(ctx: Ctx, cmd: string, args: string): Promise<void> {
    if (cmd === "start") {
      ctx.states.clear(ctx.fromId);
      if (args) return linkAccount(ctx, args.split(/\s+/)[0]);
      return showMenu(ctx);
    }
    if (cmd === "cancel") {
      ctx.states.clear(ctx.fromId);
      await ctx.send("Отменено.");
      return showMenu(ctx);
    }
    ctx.states.clear(ctx.fromId);
    if (cmd === "menu") return showMenu(ctx);
    if (cmd === "help") return showHelp(ctx);

    if (ctx.isAdmin && (await handleAdminCommand(ctx, cmd, args))) return;
    if (await handleClientCommand(ctx, cmd, args)) return;
    await ctx.send("Не знаю такой команды. Список — /help", kb([[BACK_TO_MENU]]));
  }

  async function onMessage(instance: TelegramBot, msg: TelegramBot.Message): Promise<void> {
    if (!msg.from || msg.from.is_bot || msg.chat.type !== "private") return;
    const text = (msg.text || "").trim();
    if (!text) return;

    const ctx = makeCtx(instance, msg.from, msg.chat);
    const command = /^\/([a-zA-Z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(text);
    if (command) return onCommand(ctx, command[1].toLowerCase(), (command[2] || "").trim());

    const state = ctx.states.get(ctx.fromId);
    if (state) {
      if (ctx.isAdmin && (await handleAdminText(ctx, state, text))) return;
      if (await handleClientText(ctx, state, text)) return;
    }
    if (ctx.isAdmin && /^#?\d{1,9}$/.test(text)) return openOrder(ctx, Number(text.replace("#", "")));
    await ctx.send("Не совсем понял 🙈 Откройте меню — там всё под рукой.", kb([[BACK_TO_MENU]]));
  }

  async function onCallback(instance: TelegramBot, query: TelegramBot.CallbackQuery): Promise<void> {
    const message = query.message;
    if (!message) {
      await instance.answerCallbackQuery(query.id).catch(() => undefined);
      return;
    }
    const ctx = makeCtx(instance, query.from, message.chat, message.message_id, query.id);
    const [ns, ...parts] = (query.data || "").split(":");
    try {
      switch (ns) {
        case "m":
          if (parts[0] === "cancel") {
            ctx.states.clear(ctx.fromId);
            await ctx.toast("Отменено");
          } else {
            ctx.states.clear(ctx.fromId);
          }
          await showMenu(ctx);
          break;
        case "a":
          if (!ctx.isAdmin) await ctx.toast("⛔ Нет доступа", true);
          else await handleAdminCallback(ctx, parts);
          break;
        case "c":
          if (!ctx.isPrivate) await ctx.toast("Откройте бота в личных сообщениях", true);
          else await handleClientCallback(ctx, parts);
          break;
        default:
          break;
      }
    } finally {
      await ctx.toast();
    }
  }

  async function guarded(instance: TelegramBot, chatId: number | undefined, job: () => Promise<void>): Promise<void> {
    try {
      await job();
    } catch (e) {
      console.error("[telegram-bot] ошибка обработки обновления:", e);
      if (chatId) await instance.sendMessage(chatId, "⚠️ Что-то пошло не так. Попробуйте ещё раз или откройте /menu").catch(() => undefined);
    }
  }

  /* ------------------------ Жизненный цикл ------------------------ */

  async function registerCommands(): Promise<void> {
    const instance = bot;
    if (!instance) return;
    const key = [...adminIds()].sort((a, b) => a - b).join(",");
    if (key === commandsKey) return;
    try {
      await instance.setMyCommands(CLIENT_COMMANDS);
      for (const id of adminIds()) {
        await instance.setMyCommands(ADMIN_COMMANDS, { scope: { type: "chat", chat_id: id } } as any);
      }
      commandsKey = key;
    } catch (e) {
      log(`не удалось обновить список команд: ${errText(e)}`);
    }
  }

  function start(token: string, base: string, sig: string): void {
    const instance = new TelegramBot(token, { polling: true, baseApiUrl: base });
    bot = instance;
    signature = sig;
    username = null;
    commandsKey = "";

    instance.on("message", (msg) => void guarded(instance, msg.chat?.id, () => onMessage(instance, msg)));
    instance.on("callback_query", (q) => void guarded(instance, q.message?.chat.id, () => onCallback(instance, q)));
    instance.on("polling_error", (err) => {
      const text = errText(err);
      if (text.includes("401")) {
        log("Telegram отклонил токен (401) — бот остановлен. Проверьте токен в админ-панели.");
        void stop();
        return;
      }
      if (Date.now() - lastPollingLog > 60_000) {
        lastPollingLog = Date.now();
        log(`ошибка опроса Telegram: ${text}${text.includes("409") ? " (запущен второй экземпляр бота с этим токеном?)" : ""}`);
      }
    });

    instance
      .getMe()
      .then((me) => {
        username = me.username ?? null;
        log(`запущен как @${username}`);
        return registerCommands();
      })
      .catch((e) => log(`getMe не удался: ${errText(e)}`));
  }

  async function stop(): Promise<void> {
    const instance = bot;
    if (!instance) return;
    bot = null;
    signature = "";
    username = null;
    instance.removeAllListeners();
    try {
      await instance.stopPolling();
    } catch {
      /* уже остановлен */
    }
  }

  async function doSync(): Promise<void> {
    const enabled = setting("telegram_enabled") === "true";
    const token = setting("telegram_bot_token");
    const base = normalizeBase(setting("telegram_api_base"));

    if (!enabled || !token) {
      if (bot) {
        log("остановлен: уведомления выключены или не указан токен");
        await stop();
      }
      return;
    }
    const sig = `${token}|${base}`;
    if (bot && sig === signature) {
      await registerCommands();
      return;
    }
    await stop();
    start(token, base, sig);
  }

  let chain: Promise<void> = Promise.resolve();

  return {
    sync() {
      chain = chain.then(doSync).catch((e) => console.error("[telegram-bot] sync:", e));
      return chain;
    },
    stop() {
      chain = chain.then(stop).catch(() => undefined);
      return chain;
    },
    isRunning: () => bot !== null,
    async createLinkFor(userId) {
      const instance = bot;
      if (!instance) return null;
      if (!username) {
        try {
          username = (await instance.getMe()).username ?? null;
        } catch (e) {
          log(`getMe не удался: ${errText(e)}`);
        }
      }
      if (!username) return null;
      return `https://t.me/${username}?start=${createLinkToken(db, userId)}`;
    },
    notifyAdmins: (html, opts) => sendToAdmins(html, opts?.orderId),
  };
}
