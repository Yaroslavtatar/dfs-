import express from "express";
import rateLimit from "express-rate-limit";
import path from "path";
import Database from "better-sqlite3";
import crypto from "crypto";
import TelegramBot from "node-telegram-bot-api";

// ... existing imports
// Global bot instance
let tgBot: TelegramBot | null = null;
let currentBotToken = "";

function setupTelegramBot() {
  try {
    const tokenRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_bot_token'").get() as { value: string } | undefined;
    const baseRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_api_base'").get() as { value: string } | undefined;
    const botToken = tokenRow ? tokenRow.value.trim() : "";
    const apiBase = baseRow ? baseRow.value.trim() : "https://api.telegram.org";
    
    if (!botToken || botToken === currentBotToken) return;

    if (tgBot) {
      tgBot.stopPolling();
      tgBot = null;
    }
    
    currentBotToken = botToken;
    tgBot = new TelegramBot(botToken, { polling: true, baseApiUrl: apiBase });

    tgBot.onText(/\/start(?:\s+(.+))?/, (msg, match) => {
      const chatId = msg.chat.id;
      const refId = match ? match[1] : null;

      const welcomeMsg = `Доброй пожаловать в систему защиты и уведомлений <b>CRYTEAM</b>!\n\nПерейдите на наш сайт для просмотра статуса заказов и управления услугами.\n\n<a href="https://cryteam.ru">https://cryteam.ru</a>`;

      if (refId) {
        // Attempt to link account
        try {
          db.prepare("UPDATE users SET telegram_client_chat_id = ? WHERE id = ?").run(chatId.toString(), refId);
          tgBot?.sendMessage(chatId, `✅ <b>Аккаунт успешно привязан!</b>\n\nТеперь вы будете получать уведомления обо всех изменениях статуса ваших заказов.`, { parse_mode: "HTML" });
        } catch (e) {
          console.error("Error linking telegram account:", e);
        }
      } else {
        tgBot?.sendMessage(chatId, welcomeMsg, { parse_mode: "HTML" });
      }
    });

  } catch (error) {
    console.error("Error setting up telegram bot:", error);
  }
}

// Call once on init
setTimeout(setupTelegramBot, 2000);
import { createServer as createViteServer } from "vite";
import { infoRouter } from "./src/routes/info";

// Initialize express app
const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Сайт работает за прокси (Coolify/Traefik): без этого все посетители выглядели бы одним IP
// и делили бы общий лимит. Значение 1 — ровно один доверенный прокси перед приложением.
app.set("trust proxy", 1);

app.use(express.json());

// Общий лимит на API: защита от перебора и перегрузки БД. Должен стоять до всех маршрутов.
app.use("/api", rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Слишком много запросов, попробуйте через минуту" },
}));

// API Routes
app.use("/api", infoRouter);

// Initialize SQLite database
const db = new Database(process.env.DB_PATH || "cryteam.db");

// Enable foreign keys
db.pragma("foreign_keys = ON");

// Setup Database Tables securely
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'client',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    telegram_client_chat_id TEXT
  );
`);

// Attempt to alter table if column doesn't exist
try {
  db.exec(`ALTER TABLE users ADD COLUMN telegram_client_chat_id TEXT;`);
} catch (e: any) {
  if (!e.message.includes("duplicate column name")) {
    console.error("Migration error:", e)
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_email TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL,
    category TEXT NOT NULL,
    delivery_days INTEGER NOT NULL,
    price_type TEXT NOT NULL DEFAULT 'budget'
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_email TEXT NOT NULL,
    client_name TEXT NOT NULL,
    service_id INTEGER,
    service_name TEXT NOT NULL,
    price REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    progress INTEGER NOT NULL DEFAULT 0,
    automated_report TEXT NOT NULL DEFAULT '',
    billing_status TEXT NOT NULL DEFAULT 'unpaid',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(client_email) REFERENCES users(email) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS portfolio (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    image_url TEXT NOT NULL,
    client_name TEXT,
    link TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_gateways (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    is_enabled INTEGER DEFAULT 1,
    merchant_id TEXT,
    api_key TEXT,
    provider TEXT NOT NULL,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS technologies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    version TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'code',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS ad_integrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    name TEXT NOT NULL,
    is_enabled INTEGER NOT NULL DEFAULT 0,
    config TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Alter table migrations for payment_gateways
try { db.exec(`ALTER TABLE payment_gateways ADD COLUMN merchant_id TEXT;`); } catch (e: any) {}
try { db.exec(`ALTER TABLE payment_gateways ADD COLUMN api_key TEXT;`); } catch (e: any) {}
try { db.exec(`ALTER TABLE orders ADD COLUMN yookassa_payment_id TEXT;`); } catch (e: any) {}
try { db.exec(`ALTER TABLE orders ADD COLUMN requires_payment_approval INTEGER DEFAULT 0;`); } catch (e: any) {}
try { db.exec(`ALTER TABLE orders ADD COLUMN is_payment_approved INTEGER DEFAULT 0;`); } catch (e: any) {}
try { db.exec(`ALTER TABLE services ADD COLUMN price_type TEXT DEFAULT 'budget';`); } catch (e: any) {}
try { db.exec(`ALTER TABLE services ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;`); } catch (e: any) {}

// Seed technologies shown in the "Инфраструктура" block (editable from the admin panel)
const technologiesCount = db.prepare("SELECT count(*) as count FROM technologies").get() as { count: number };
if (technologiesCount.count === 0) {
  const insertTech = db.prepare(`
    INSERT INTO technologies (name, category, version, description, icon, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const defaultTech: [string, string, string, string, string][] = [
    ["React + Vite SPA", "frontend", "v18.x / v19.x", "Ультрабыстрые интерфейсы со сложной компонентной логикой", "code"],
    ["Node.js & Express", "backend", "v20.x", "Отказоустойчивое ядро, асинхронные обработчики", "cpu"],
    ["SQLite Safe Storage", "db", "v3.x", "Локальное транзакционное решение, устойчивое к сбоям", "database"],
    ["TypeScript Core", "other", "v5.x", "Строгая типизация для исключения рантайм-сбоев", "terminal"],
    ["Tailwind CSS", "frontend", "v4.0", "Адаптивные и отзывчивые интерфейсы с чистой версткой", "laptop"],
    ["Drizzle ORM", "db", "v0.30", "Типизированные безопасные SQL-запросы к БД", "settings"],
    ["Security Sandboxing", "sec", "Core Protection", "Надежное экранирование ввода и валидация данных", "shield"],
    ["XSS Protection Module", "sec", "Header Security", "Контроль заголовков контента (CSPs) и авторизация по соли", "shield"],
    ["D3 & Recharts Engines", "frontend", "v2.x", "Интерактивные диаграммы и динамическая отрисовка финансовых логов", "chart"],
    ["JSON Web Tokens (JWT)", "sec", "Session", "Шифрование клиентской сессии и безопасность cookies", "shield"],
  ];
  defaultTech.forEach(([name, category, version, description, icon], index) => {
    insertTech.run(name, category, version, description, icon, (index + 1) * 10);
  });
}

// Enforcement: Only YooKassa allowed
db.prepare("DELETE FROM payment_gateways WHERE provider != 'yookassa'").run();
const gatewayCount = db.prepare("SELECT COUNT(*) as count FROM payment_gateways").get() as { count: number };
if (gatewayCount.count === 0) {
  db.prepare(`
    INSERT INTO payment_gateways (id, name, is_enabled, provider, description)
    VALUES 
    ('yookassa_default', 'ЮKassa', 1, 'yookassa', 'Оплата картами РФ, СБП и ЮMoney')
  `).run();
}

// Prepopulate settings default values
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('studio_name', 'CRYTEAM')").run();
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('studio_address', 'г. Москва, ул. Примерная, д. 1')").run();
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('studio_email', 'info@cryteam.ru')").run();
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('studio_phone', '+7 (495) 000-00-00')").run();
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('telegram_api_base', 'https://api.telegram.org')").run();

// Seed default users so demo logins actually work
const adminCheck = db.prepare("SELECT * FROM users WHERE email = ?").get("admin@cryteam.ru");
if (!adminCheck) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword("admin123", salt);
  db.prepare(`
    INSERT INTO users (email, name, password_hash, salt, role)
    VALUES ('admin@cryteam.ru', 'Администратор Студии', ?, ?, 'admin')
  `).run(hash, salt);
}

const clientCheck = db.prepare("SELECT * FROM users WHERE email = ?").get("fastuser@cryteam.ru");
if (!clientCheck) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword("client123", salt);
  db.prepare(`
    INSERT INTO users (email, name, password_hash, salt, role)
    VALUES ('fastuser@cryteam.ru', 'Дмитрий Клиент', ?, ?, 'client')
  `).run(hash, salt);
}

// Prepopulate Services default catalog if empty
const servicesCount = db.prepare("SELECT count(*) as count FROM services").get() as { count: number };
if (servicesCount.count === 0) {
  const insertService = db.prepare(`
    INSERT INTO services (name, description, price, category, delivery_days) 
    VALUES (?, ?, ?, ?, ?)
  `);
  
  insertService.run(
    "Сайт-визитка (Landing Page)",
    "Высококонверсионный одностраничный сайт для продвижения товаров, услуг или личного бренда. Индивидуальный дизайн, адаптивная верстка, базовая SEO-оптимизация и анимация.",
    15000,
    "Разработка",
    5
  );
  insertService.run(
    "Корпоративный сайт",
    "Многостраничный сайт для бизнеса. Представительский дизайн, разделы компании, каталог с фильтрацией, блог, формы обратной связи и интеграция с почтой.",
    35000,
    "Разработка",
    14
  );
  insertService.run(
    "Интернет-магазин (E-Commerce)",
    "Полноценная торговая площадка: корзина, личный кабинет покупателя, управление заказами, фильтрация товаров, интеграция платежной системы РФ и доставка.",
    55000,
    "Разработка",
    21
  );
  insertService.run(
    "Техническая поддержка и SEO",
    "Комплексное обслуживание сайта: защита от сбоев, регулярное обновление контента, ускорение работы, мониторинг и продвижение в поисковых системах Яндекс/Google.",
    10000,
    "Поддержка",
    30
  );
}

// Prepopulate Portfolio if empty
const portfolioCount = db.prepare("SELECT count(*) as count FROM portfolio").get() as { count: number };
if (portfolioCount.count === 0) {
  const insertProject = db.prepare(`
    INSERT INTO portfolio (title, description, category, image_url, client_name, link)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    "Alpha Delivery",
    "Система доставки еды с умным распределением курьеров. Разработан веб-интерфейс, мобильная версия, админ-панель для ресторанов.",
    "Web-приложения",
    "https://images.unsplash.com/photo-1526367790999-01507d6444d3?auto=format&fit=crop&w=800&q=80",
    "ООО Альфа-Фуд",
    "https://alpha-delivery-example.ru"
  );

  insertProject.run(
    "Solara Fashion",
    "Интернет-магазин премиальной одежды с адаптивной фильтрацией товаров, 3D-просмотром моделей и рассрочкой платежа.",
    "Интернет-магазины",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80",
    "Solara Team LLC",
    "https://solara-fashion-example.ru"
  );

  insertProject.run(
    "Zenith Smart House",
    "Корпоративный сайт и лендинг для стартапа в сфере IoT. Интерактивные схемы дома, калькулятор стоимости инсталляции.",
    "Корпоративные сайты",
    "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80",
    "Зенит Технологии",
    "https://zenith-smarthouse-example.ru"
  );
}

// Helper Functions for Cryptography & Secure Session Management
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
}

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function getUserFromToken(token: string) {
  const session = db.prepare("SELECT * FROM sessions WHERE token = ?").get(token) as { user_email: string; expires_at: string } | undefined;
  if (!session) return null;

  if (new Date(session.expires_at) < new Date()) {
    // Delete expired session
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  const user = db.prepare("SELECT rowid as id, email, name, role, created_at FROM users WHERE email = ?").get(session.user_email) as {
    id: number;
    email: string;
    name: string;
    role: string;
    created_at: string;
  } | undefined;

  return user || null;
}

// Middleware for authentication
const authenticateUser = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const token = req.headers["x-auth-token"] as string;
  if (!token) {
    res.status(401).json({ error: "Неавторизованный доступ (ошибка токена)" });
    return;
  }

  const user = getUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: "Сессия истекла или недействительна" });
    return;
  }

  (req as any).user = user;
  next();
};

// Middleware for admin access
const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const user = (req as any).user;
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "Доступ запрещен (требуются права администратора)" });
    return;
  }
  next();
};

// Helper function to send Telegram notifications asynchronously
async function sendTelegramNotification(message: string) {
  try {
    const enabledRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_enabled'").get() as { value: string } | undefined;
    const enabled = enabledRow ? enabledRow.value === "true" : false;
    if (!enabled) return;

    const tokenRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_bot_token'").get() as { value: string } | undefined;
    const chatIdRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_chat_id'").get() as { value: string } | undefined;

    const botToken = tokenRow ? tokenRow.value.trim() : "";
    const chatId = chatIdRow ? chatIdRow.value.trim() : "";

    if (!botToken || !chatId) {
      console.log("Telegram notification configuration is incomplete.");
      return;
    }

    // Default to CRYTEAM
    const baseUrlRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_api_base'").get() as { value: string } | undefined;
    let apiBase = baseUrlRow ? baseUrlRow.value.trim() : "https://api.telegram.org";
    if (apiBase && !apiBase.startsWith('http://') && !apiBase.startsWith('https://')) {
      apiBase = 'https://' + apiBase;
    }

    const url = `${apiBase}/bot${botToken}/sendMessage`;
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: "HTML" })
    });
  } catch (err) {
    console.error("Error sending telegram notification:", err);
  }
}

async function sendClientTelegramNotification(userId: number, message: string) {
  try {
    const enabledRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_enabled'").get() as { value: string } | undefined;
    const enabled = enabledRow ? enabledRow.value === "true" : false;
    if (!enabled) return;

    const userRow = db.prepare("SELECT telegram_client_chat_id FROM users WHERE id = ?").get(userId) as any;
    if (!userRow || !userRow.telegram_client_chat_id) return;

    const tokenRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_bot_token'").get() as { value: string } | undefined;
    const botToken = tokenRow ? tokenRow.value.trim() : "";

    if (!botToken) return;

    const baseUrlRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_api_base'").get() as { value: string } | undefined;
    const apiBase = baseUrlRow ? baseUrlRow.value.trim() : "https://api.telegram.org";

    const url = `${apiBase}/bot${botToken}/sendMessage`;
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: userRow.telegram_client_chat_id, text: message, parse_mode: "HTML" })
    });
  } catch (err) {
    console.error("Error sending client telegram notification:", err);
  }
}

/* --- BACKEND API ENDPOINTS --- */

// 1. Auth Registered Check & Auth Endpoints
app.post("/api/auth/register", (req, res) => {
  try {
    const { email, name, password } = req.body;

    if (!email || !name || !password) {
      res.status(400).json({ error: "Пожалуйста, заполните все обязательные поля" });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ error: "Некорректный формат email адреса" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Пароль должен быть длиной не менее 6 символов" });
      return;
    }

    // Auto-promote email with 'admin@cryteam.ru' or containing 'admin' as an admin role for visual testing
    const processedEmail = email.toLowerCase().trim();
    const role = (processedEmail === "admin@cryteam.ru" || processedEmail.startsWith("admin@")) ? "admin" : "client";

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);

    const insertUser = db.prepare(`
      INSERT INTO users (email, name, password_hash, salt, role)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertUser.run(processedEmail, name.trim(), passwordHash, salt, role);

    // Auto-create session
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
    db.prepare("INSERT INTO sessions (token, user_email, expires_at) VALUES (?, ?, ?)")
      .run(token, processedEmail, expiresAt);

    // Create a welcome notification
    db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
      .run(
        processedEmail,
        "Добро пожаловать в CRYTEAM!",
        `Уважаемый ${name}, рады приветствовать вас в нашей цифровой студии. Здесь вы можете следить за заказами и совершать покупки.`
      );

    const newUserRowid = db.prepare("SELECT rowid as id FROM users WHERE email = ?").get(processedEmail) as any;
    
    res.status(201).json({
      user: { id: newUserRowid?.id || 6409, email: processedEmail, name, role, created_at: new Date().toISOString() },
      token
    });
  } catch (error: any) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      res.status(400).json({ error: "Пользователь с таким email уже зарегистрирован" });
    } else {
      console.error(error);
      res.status(500).json({ error: "Внутренняя ошибка сервера при регистрации" });
    }
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Укажите email и пароль" });
      return;
    }

    const processedEmail = email.toLowerCase().trim();
    // Demo restrictions removed as per user request

    const user = db.prepare("SELECT rowid as id, * FROM users WHERE email = ?").get(processedEmail) as any;

    if (!user) {
      res.status(400).json({ error: "Неверный логин или пароль" });
      return;
    }

    const verificationHash = hashPassword(password, user.salt);
    if (verificationHash !== user.password_hash) {
      res.status(400).json({ error: "Неверный логин или пароль" });
      return;
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
    db.prepare("INSERT INTO sessions (token, user_email, expires_at) VALUES (?, ?, ?)")
      .run(token, processedEmail, expiresAt);

    res.json({
      user: {
        id: user.id || 6409,
        email: user.email,
        name: user.name,
        role: user.role,
        created_at: user.created_at
      },
      token
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Ошибка авторизации на сервере" });
  }
});

app.get("/api/auth/me", (req, res) => {
  const token = req.headers["x-auth-token"] as string;
  if (!token) {
    res.status(401).json({ error: "Токен не предоставлен" });
    return;
  }

  const user = getUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: "Токен устарел" });
    return;
  }

  res.json({ user });
});

app.post("/api/auth/logout", (req, res) => {
  const token = req.headers["x-auth-token"] as string;
  if (token) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  res.json({ success: true });
});

// Settings Management Endpoints
app.get("/api/settings", (req, res) => {
  try {
    const rows = db.prepare("SELECT * FROM settings").all() as { key: string; value: string }[];
    const settings: Record<string, any> = {};
    for (const r of rows) {
      if (r.value === "true") {
        settings[r.key] = true;
      } else if (r.value === "false") {
        settings[r.key] = false;
      } else {
        settings[r.key] = r.value;
      }
    }
    // Set defaults if some settings don't exist yet
    if (settings.demo_logins_enabled === undefined) settings.demo_logins_enabled = true;
    if (settings.telegram_enabled === undefined) settings.telegram_enabled = false;
    if (settings.telegram_bot_token === undefined) settings.telegram_bot_token = "";
    if (settings.telegram_chat_id === undefined) settings.telegram_chat_id = "";
    if (settings.yoomoney_wallet === undefined) settings.yoomoney_wallet = "";
    if (settings.yoomoney_secret === undefined) settings.yoomoney_secret = "";
    if (settings.yoomoney_enabled === undefined) settings.yoomoney_enabled = false;
    if (settings.yookassa_shop_id === undefined) settings.yookassa_shop_id = "";
    if (settings.yookassa_secret_key === undefined) settings.yookassa_secret_key = "";
    if (settings.yookassa_enabled === undefined) settings.yookassa_enabled = false;
    if (settings.ads_enabled === undefined) settings.ads_enabled = true;

    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить настройки" });
  }
});

app.put("/api/settings", authenticateUser, requireAdmin, (req, res) => {
  try {
    const body = req.body;
    for (const [key, val] of Object.entries(body)) {
      let stringValue = String(val);
      if (typeof val === "boolean") {
        stringValue = val ? "true" : "false";
      }
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)")
        .run(key, stringValue);
    }
    
    const rows = db.prepare("SELECT * FROM settings").all() as { key: string; value: string }[];
    const settings: Record<string, any> = {};
    for (const r of rows) {
      if (r.value === "true") {
        settings[r.key] = true;
      } else if (r.value === "false") {
        settings[r.key] = false;
      } else {
        settings[r.key] = r.value;
      }
    }
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ error: "Не удалось сохранить настройки" });
  }
});

// Telegram testing endpoint
app.post("/api/telegram/test", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { bot_token, chat_id } = req.body;
    if (!bot_token || !chat_id) {
      res.status(400).json({ error: "Не указан токен или ID чата" });
      return;
    }
    
    const baseUrlRow = db.prepare("SELECT value FROM settings WHERE key = 'telegram_api_base'").get() as { value: string } | undefined;
    let apiBase = baseUrlRow ? baseUrlRow.value.trim() : "https://api.telegram.org";
    if (apiBase && !apiBase.startsWith('http://') && !apiBase.startsWith('https://')) {
      apiBase = 'https://' + apiBase;
    }
    
    const url = `${apiBase}/bot${bot_token.trim()}/sendMessage`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat_id.trim(),
        text: "<b>🔔 Проверка связи с CRYTEAM Studio!</b>\n\nЕсли вы читаете это сообщение, значит интеграция Telegram-уведомлений успешно настроена и готова к приему лидов.",
        parse_mode: "HTML"
      })
    });
    
    if (response.ok) {
      res.json({ success: true, message: "Тестовое уведомление успешно отправлено!" });
    } else {
      const errorText = await response.text();
      res.status(400).json({ error: `Сбой API Telegram (HTTP ${response.status}): ${errorText}` });
    }
  } catch (err: any) {
    res.status(500).json({ error: `Сбой соединения с Telegram API: ${err.message}` });
  }
});

app.get("/api/user/telegram-link", authenticateUser, async (req, res) => {
  try {
    const user = (req as any).user;
    if (!tgBot) {
      res.status(400).json({ error: "Telegram bot is not configured" });
      return;
    }
    const botInfo = await tgBot.getMe();
    const link = `https://t.me/${botInfo.username}?start=${user.id}`;
    res.json({ link });
  } catch (err) {
    res.status(500).json({ error: "Could not generate link" });
  }
});


// 2. Services Catalog
// Публичный каталог показывает только активные услуги; админ видит все через /api/admin/services
app.get("/api/services", (req, res) => {
  try {
    const services = db.prepare("SELECT * FROM services WHERE is_active = 1 ORDER BY id DESC").all();
    res.json(services);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить каталог услуг" });
  }
});

app.get("/api/admin/services", authenticateUser, requireAdmin, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM services ORDER BY id DESC").all());
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить каталог услуг" });
  }
});

function parseServiceBody(body: any): { value?: { name: string; description: string; price: number; category: string; delivery_days: number; price_type: string; is_active: number }; error?: string } {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const category = typeof body?.category === "string" ? body.category.trim() : "";
  const price = Number(body?.price);
  const deliveryDays = Number(body?.delivery_days);
  if (!name || !description || !category || !Number.isFinite(price) || price < 0 || !Number.isFinite(deliveryDays) || deliveryDays < 0) {
    return { error: "Предоставлены неполные или неверные данные услуги" };
  }
  if (name.length > 160 || category.length > 40 || description.length > 2000) {
    return { error: "Слишком длинное название, категория или описание" };
  }
  return {
    value: {
      name,
      description,
      price,
      category,
      delivery_days: Math.round(deliveryDays),
      price_type: body?.price_type === "price" ? "price" : "budget",
      is_active: body?.is_active === false || body?.is_active === 0 ? 0 : 1,
    },
  };
}

app.post("/api/services", authenticateUser, requireAdmin, (req, res) => {
  try {
    const parsed = parseServiceBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const s = parsed.value;
    const result = db.prepare(`
      INSERT INTO services (name, description, price, category, delivery_days, price_type, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(s.name, s.description, s.price, s.category, s.delivery_days, s.price_type, s.is_active);

    res.status(201).json({ id: Number(result.lastInsertRowid), ...s });
  } catch (error) {
    res.status(500).json({ error: "Ошибка при добавлении услуги в каталог" });
  }
});

app.put("/api/services/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const parsed = parseServiceBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const s = parsed.value;
    const result = db.prepare(`
      UPDATE services
      SET name = ?, description = ?, price = ?, category = ?, delivery_days = ?, price_type = ?, is_active = ?
      WHERE id = ?
    `).run(s.name, s.description, s.price, s.category, s.delivery_days, s.price_type, s.is_active, Number(id));

    if (result.changes === 0) {
      res.status(404).json({ error: "Услуга не найдена" });
      return;
    }

    res.json({ id: Number(id), ...s });
  } catch (error) {
    res.status(500).json({ error: "Не удалось обновить услугу" });
  }
});

app.delete("/api/services/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare("DELETE FROM services WHERE id = ?").run(Number(id));

    if (result.changes === 0) {
      res.status(404).json({ error: "Услуга не найдена" });
      return;
    }

    res.json({ success: true, id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: "Не удалось удалить услугу" });
  }
});


// 2.1 Technologies (блок «Инфраструктура» на главной, редактируется в админке)
const TECH_CATEGORIES = ["frontend", "backend", "db", "sec", "other"];
const TECH_ICONS = ["code", "cpu", "database", "terminal", "laptop", "settings", "shield", "chart", "globe", "cloud", "bot", "lock"];

function parseTechnologyBody(body: any): { value?: { name: string; category: string; version: string; description: string; icon: string; sort_order: number; is_visible: number }; error?: string } {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) return { error: "Укажите название технологии" };
  if (name.length > 80) return { error: "Название не длиннее 80 символов" };
  const category = TECH_CATEGORIES.includes(body?.category) ? body.category : "other";
  const version = typeof body?.version === "string" ? body.version.trim().slice(0, 40) : "";
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 300) : "";
  const icon = TECH_ICONS.includes(body?.icon) ? body.icon : "code";
  const sortOrder = Number.isFinite(Number(body?.sort_order)) ? Math.round(Number(body.sort_order)) : 0;
  return {
    value: {
      name,
      category,
      version,
      description,
      icon,
      sort_order: sortOrder,
      is_visible: body?.is_visible === false || body?.is_visible === 0 ? 0 : 1,
    },
  };
}

app.get("/api/technologies", (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM technologies WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC").all());
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить технологии" });
  }
});

app.get("/api/admin/technologies", authenticateUser, requireAdmin, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM technologies ORDER BY sort_order ASC, id ASC").all());
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить технологии" });
  }
});

app.post("/api/admin/technologies", authenticateUser, requireAdmin, (req, res) => {
  try {
    const parsed = parseTechnologyBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const t = parsed.value;
    // Новая технология по умолчанию встаёт в конец списка
    if (req.body?.sort_order === undefined || req.body?.sort_order === "") {
      const max = db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM technologies").get() as { m: number };
      t.sort_order = max.m + 10;
    }
    const result = db.prepare(`
      INSERT INTO technologies (name, category, version, description, icon, sort_order, is_visible)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(t.name, t.category, t.version, t.description, t.icon, t.sort_order, t.is_visible);
    res.status(201).json({ id: Number(result.lastInsertRowid), ...t });
  } catch (error) {
    res.status(500).json({ error: "Не удалось добавить технологию" });
  }
});

app.put("/api/admin/technologies/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const parsed = parseTechnologyBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const t = parsed.value;
    const result = db.prepare(`
      UPDATE technologies
      SET name = ?, category = ?, version = ?, description = ?, icon = ?, sort_order = ?, is_visible = ?
      WHERE id = ?
    `).run(t.name, t.category, t.version, t.description, t.icon, t.sort_order, t.is_visible, Number(req.params.id));
    if (result.changes === 0) {
      res.status(404).json({ error: "Технология не найдена" });
      return;
    }
    res.json({ id: Number(req.params.id), ...t });
  } catch (error) {
    res.status(500).json({ error: "Не удалось обновить технологию" });
  }
});

app.delete("/api/admin/technologies/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const result = db.prepare("DELETE FROM technologies WHERE id = ?").run(Number(req.params.id));
    if (result.changes === 0) {
      res.status(404).json({ error: "Технология не найдена" });
      return;
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не удалось удалить технологию" });
  }
});

// 2.2 Advertising integrations (вкладка «Реклама»)
const AD_PROVIDERS = ["adfox", "yandex_rsya", "custom_code", "direct"] as const;
type AdProvider = typeof AD_PROVIDERS[number];

const str = (v: any, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isHttpUrl = (v: string) => /^https?:\/\/[^\s"'<>]+$/i.test(v);
const isImageUrl = (v: string) => isHttpUrl(v) || /^\/[A-Za-z0-9_\-./]+$/.test(v);
const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

// Конфигурацию каждого провайдера проверяем строго: ID попадают в скрипты на странице,
// поэтому принимаем только ожидаемый формат, а не произвольную строку.
function sanitizeAdConfig(provider: AdProvider, raw: any): { config?: Record<string, any>; error?: string } {
  const c = raw && typeof raw === "object" ? raw : {};
  switch (provider) {
    case "adfox": {
      const ownerId = str(c.owner_id, 12);
      if (!/^\d{1,12}$/.test(ownerId)) return { error: "Adfox: укажите числовой ownerId (ID аккаунта Adfox)" };
      const p1 = str(c.p1, 10);
      const p2 = str(c.p2, 10);
      if ((p1 && !/^[a-z0-9]+$/i.test(p1)) || (p2 && !/^[a-z0-9]+$/i.test(p2))) {
        return { error: "Adfox: параметры p1 и p2 — латинские буквы и цифры (до 10 символов)" };
      }
      return { config: { owner_id: ownerId, p1, p2, height: clampHeight(c.height, 250) } };
    }
    case "yandex_rsya": {
      const blockId = str(c.block_id, 40);
      if (!/^[A-Za-z]{1,4}-[A-Za-z]{1,4}-\d{1,12}-\d{1,6}$/.test(blockId)) {
        return { error: "Яндекс Реклама: ID блока вида R-A-123456-1" };
      }
      return { config: { block_id: blockId, height: clampHeight(c.height, 250) } };
    }
    case "custom_code": {
      const html = typeof c.html === "string" ? c.html.trim() : "";
      if (!html) return { error: "Вставьте код рекламного блока" };
      if (html.length > 20000) return { error: "Код блока не длиннее 20 000 символов" };
      return { config: { html, height: clampHeight(c.height, 250) } };
    }
    case "direct": {
      const title = str(c.title, 120);
      const text = str(c.text, 400);
      const imageUrl = str(c.image_url, 500);
      const link = str(c.link, 500);
      const advertiser = str(c.advertiser, 120);
      const erid = str(c.erid, 64);
      const buttonText = str(c.button_text, 30) || "Подробнее";
      const startDate = str(c.start_date, 10);
      const endDate = str(c.end_date, 10);
      if (!title) return { error: "Прямая реклама: укажите заголовок" };
      if (!isHttpUrl(link)) return { error: "Прямая реклама: ссылка должна начинаться с http:// или https://" };
      if (imageUrl && !isImageUrl(imageUrl)) return { error: "Прямая реклама: неверный адрес изображения" };
      if (!advertiser) return { error: "Прямая реклама: укажите рекламодателя (он показывается в пометке «Реклама»)" };
      if (erid && !/^[A-Za-z0-9]+$/.test(erid)) return { error: "Токен erid — латинские буквы и цифры" };
      if ((startDate && !isIsoDate(startDate)) || (endDate && !isIsoDate(endDate))) return { error: "Даты в формате ГГГГ-ММ-ДД" };
      if (startDate && endDate && startDate > endDate) return { error: "Дата окончания раньше даты начала" };
      return { config: { title, text, image_url: imageUrl, link, advertiser, erid, button_text: buttonText, start_date: startDate, end_date: endDate } };
    }
  }
}

function clampHeight(v: any, fallback: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1200, Math.max(50, n));
}

function mapAdRow(row: any) {
  let config: Record<string, any> = {};
  try { config = JSON.parse(row.config || "{}"); } catch { config = {}; }
  return { id: row.id, provider: row.provider, name: row.name, is_enabled: !!row.is_enabled, config, created_at: row.created_at };
}

function adsGloballyEnabled(): boolean {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'ads_enabled'").get() as { value: string } | undefined;
  return !row || row.value !== "false";
}

// Публичный список: только включённые интеграции; у прямой рекламы учитываем даты показа
app.get("/api/ads", (req, res) => {
  try {
    if (!adsGloballyEnabled()) {
      res.json({ enabled: false, items: [] });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const items = db.prepare("SELECT * FROM ad_integrations WHERE is_enabled = 1 ORDER BY id ASC").all()
      .map(mapAdRow)
      .filter((ad: any) => {
        if (ad.provider !== "direct") return true;
        const { start_date, end_date } = ad.config;
        if (start_date && today < start_date) return false;
        if (end_date && today > end_date) return false;
        return true;
      })
      .map((ad: any) => ({ id: ad.id, provider: ad.provider, name: ad.name, config: ad.config }));
    res.json({ enabled: true, items });
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить рекламу" });
  }
});

app.get("/api/admin/ads", authenticateUser, requireAdmin, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM ad_integrations ORDER BY id ASC").all().map(mapAdRow));
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить рекламные интеграции" });
  }
});

function parseAdBody(body: any): { value?: { provider: AdProvider; name: string; is_enabled: number; config: string }; error?: string } {
  const provider = body?.provider as AdProvider;
  if (!AD_PROVIDERS.includes(provider)) return { error: "Неизвестный тип рекламной интеграции" };
  const name = str(body?.name, 80);
  if (!name) return { error: "Укажите название интеграции" };
  const checked = sanitizeAdConfig(provider, body?.config);
  if (!checked.config) return { error: checked.error };
  return {
    value: {
      provider,
      name,
      is_enabled: body?.is_enabled ? 1 : 0,
      config: JSON.stringify(checked.config),
    },
  };
}

app.post("/api/admin/ads", authenticateUser, requireAdmin, (req, res) => {
  try {
    const parsed = parseAdBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const a = parsed.value;
    const result = db.prepare("INSERT INTO ad_integrations (provider, name, is_enabled, config) VALUES (?, ?, ?, ?)")
      .run(a.provider, a.name, a.is_enabled, a.config);
    const row = db.prepare("SELECT * FROM ad_integrations WHERE id = ?").get(Number(result.lastInsertRowid));
    res.status(201).json(mapAdRow(row));
  } catch (error) {
    res.status(500).json({ error: "Не удалось добавить рекламную интеграцию" });
  }
});

app.put("/api/admin/ads/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const parsed = parseAdBody(req.body);
    if (!parsed.value) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const a = parsed.value;
    const result = db.prepare("UPDATE ad_integrations SET provider = ?, name = ?, is_enabled = ?, config = ? WHERE id = ?")
      .run(a.provider, a.name, a.is_enabled, a.config, Number(req.params.id));
    if (result.changes === 0) {
      res.status(404).json({ error: "Интеграция не найдена" });
      return;
    }
    const row = db.prepare("SELECT * FROM ad_integrations WHERE id = ?").get(Number(req.params.id));
    res.json(mapAdRow(row));
  } catch (error) {
    res.status(500).json({ error: "Не удалось обновить рекламную интеграцию" });
  }
});

app.delete("/api/admin/ads/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const result = db.prepare("DELETE FROM ad_integrations WHERE id = ?").run(Number(req.params.id));
    if (result.changes === 0) {
      res.status(404).json({ error: "Интеграция не найдена" });
      return;
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не удалось удалить рекламную интеграцию" });
  }
});

app.get("/api/admin/orders/:userId", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { userId } = req.params;
    const user = db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as { email: string } | undefined;
    if (!user) {
       res.status(404).json({ error: "Пользователь не найден" });
       return;
    }
    const orders = db.prepare("SELECT * FROM orders WHERE client_email = ? ORDER BY id DESC").all(user.email);
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить заказы клиента" });
  }
});

// 3. Orders Management
app.get("/api/orders", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    let orders;
    if (user.role === "admin") {
      orders = db.prepare("SELECT * FROM orders ORDER BY id DESC").all();
    } else {
      orders = db.prepare("SELECT * FROM orders WHERE client_email = ? ORDER BY id DESC").all(user.email);
    }
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить заказы" });
  }
});

app.post("/api/orders", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    const { service_id, customName, customPrice, contact_info } = req.body;

    let targetServiceId: number | null = null;
    let targetServiceName = "";
    let targetPrice = 0;

    // Default to "Договорная" for custom order in ID 9999
    if (service_id === 9999) {
      targetServiceName = "Кастомный проект (Индивидуально)";
      targetPrice = 0;
      targetServiceId = null;
    } else if (service_id) {
      const service = db.prepare("SELECT * FROM services WHERE id = ?").get(service_id) as any;
      if (!service || service.is_active === 0) {
        res.status(404).json({ error: "Выбранная услуга не найдена в каталоге" });
        return;
      }
      targetServiceId = service.id;
      targetServiceName = service.name;
      targetPrice = service.price;
    } else if (customName && customPrice) {
      targetServiceName = customName;
      targetPrice = Number(customPrice);
    } else {
      res.status(400).json({ error: "Необходимо указать ID услуги либо передать параметры индивидуального проекта" });
      return;
    }

    const initialReport = `Заказ создан. Ожидается подписание договора и согласование деталей.\nСвязь с клиентом: ${contact_info || "Не указан"}\nОжидается оплата счета на сумму ${targetPrice.toLocaleString("ru-RU")} руб.`;

    const insertOrder = db.prepare(`
      INSERT INTO orders (client_email, client_name, service_id, service_name, price, status, progress, automated_report, billing_status)
      VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, 'unpaid')
    `);

    const result = insertOrder.run(
      user.email,
      user.name,
      targetServiceId,
      targetServiceName,
      targetPrice,
      initialReport
    );

    // Instantly notify client
    db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
      .run(
        user.email,
        "Заказ оформлен (Запрос на связь)",
        `Вы успешно запросили разработку услуги "${targetServiceName}". Мы свяжемся с вами по указанному контакту для составления договора. Для начала работы произведите оплату счета в личном кабинете после заключения договора.`
      );

    // Send Telegram Notification to admin
    const orderMsg = `<b>🆕 Новый заказ на CRYTEAM!</b>\n\n<b>Заказчик:</b> ${user.name} (${user.email})\n<b>Контакт для связи:</b> ${contact_info || "Не указан"}\n<b>Услуга:</b> ${targetServiceName}\n<b>Сумма счёта:</b> ${targetPrice.toLocaleString("ru-RU")} ₽\n<b>Статус оплаты:</b> Ожидает (необходим договор)`;
    sendTelegramNotification(orderMsg);

    res.status(201).json({
      id: result.lastInsertRowid,
      client_email: user.email,
      client_name: user.name,
      service_id: targetServiceId,
      service_name: targetServiceName,
      price: targetPrice,
      status: "pending",
      progress: 0,
      automated_report: initialReport,
      billing_status: "unpaid",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Ошибка при создании заказа" });
  }
});

// Secure order payment integration (visual simulation checking and executing status updates)
app.post("/api/orders/:id/pay", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;
    const { cardHolder, cardNumber, secureCode } = req.body;

    if (!cardNumber || !cardHolder || !secureCode) {
      res.status(400).json({ error: "Пожалуйста, заполните реквизиты платежа" });
      return;
    }

    // Protection against unauthorized order access: clients can only pay for their OWN orders
    const orderQuery = user.role === "admin" 
      ? db.prepare("SELECT * FROM orders WHERE id = ?") 
      : db.prepare("SELECT * FROM orders WHERE id = ? AND client_email = ?");
    
    const order = user.role === "admin" ? orderQuery.get(Number(id)) : orderQuery.get(Number(id), user.email);
    
    if (!(order as any)) {
      res.status(404).json({ error: "Заказ не найден или у вас нет прав на его оплату" });
      return;
    }

    if ((order as any).billing_status === "paid") {
      res.status(400).json({ error: "Этот заказ уже оплачен" });
      return;
    }

    if ((order as any).requires_payment_approval === 1 && (order as any).is_payment_approved === 0) {
      res.status(403).json({ error: "Оплата заблокирована. Ожидается подтверждение администратора." });
      return;
    }

    const payReport = `Оплата успешно получена. Заказ передан в разработку. Стартовый аудит проекта запланирован в ближайшее время.`;

    db.prepare(`
      UPDATE orders 
      SET billing_status = 'paid', status = 'in_progress', progress = 10, automated_report = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(payReport, Number(id));

    // Client Notification
    db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
      .run(
        (order as any).client_email,
        "Оплата успешно произведена",
        `Оплата за услугу "${(order as any).service_name}" в размере ${(order as any).price.toLocaleString("ru-RU")} руб. получена. Проект передан разработчикам CRYTEAM!`
      );

    // Notify admins if applicable
    const admins = db.prepare("SELECT email FROM users WHERE role = 'admin'").all() as { email: string }[];
    for (const admin of admins) {
      db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
        .run(
          admin.email,
          "Поступила оплата заказа",
          `Клиент ${(order as any).client_name} (${(order as any).client_email}) оплатил проект "${(order as any).service_name}" на сумму ${(order as any).price.toLocaleString("ru-RU")} руб.`
        );
    }

    // Send Telegram Notification to admin on payment
    const payMsg = `<b>💳 Получена оплата заказа #${id}!</b>\n\n<b>Заказчик:</b> ${(order as any).client_name} (${(order as any).client_email})\n<b>Проект:</b> ${(order as any).service_name}\n<b>Сумма платежа:</b> ${(order as any).price.toLocaleString("ru-RU")} ₽\n<b>Статус проекта:</b> В разработке (10%)`;
    sendTelegramNotification(payMsg);

    res.json({ success: true, message: "Оплата успешно прошла!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Критическая ошибка платежного шлюза" });
  }
});

// YooKassa Payment initiation route (calls official YooKassa API)
app.post("/api/orders/:id/yookassa-payment", authenticateUser, async (req, res) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;

    const orderQuery = user.role === "admin" 
      ? db.prepare("SELECT * FROM orders WHERE id = ?") 
      : db.prepare("SELECT * FROM orders WHERE id = ? AND client_email = ?");
    
    const order = user.role === "admin" ? orderQuery.get(Number(id)) : orderQuery.get(Number(id), user.email);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден или у вас нет прав на его оплату" });
      return;
    }

    if ((order as any).billing_status === "paid") {
      res.status(400).json({ error: "Этот заказ уже оплачен" });
      return;
    }

    if ((order as any).requires_payment_approval === 1 && (order as any).is_payment_approved === 0) {
      res.status(403).json({ error: "Оплата заблокирована. Ожидается подтверждение администратора." });
      return;
    }

    const gateway = db.prepare("SELECT * FROM payment_gateways WHERE provider = 'yookassa' LIMIT 1").get() as any;
    
    const shopId = gateway?.merchant_id ? gateway.merchant_id.trim() : "";
    const secretKey = gateway?.api_key ? gateway.api_key.trim() : "";
    const yookassaEnabled = gateway ? gateway.is_enabled === 1 : false;

    // Use full url path for redirection and put query params BEFORE the hash to prevent Yookassa stripping them
    const baseUrl = req.headers.origin || "http://localhost:3000";
    const returnUrl = `${baseUrl}/?yookassa_status=check&order_id=${id}#/cabinet`;

    if (yookassaEnabled && shopId && secretKey) {
      try {
        const basicAuth = Buffer.from(`${shopId}:${secretKey}`).toString("base64");
        const idempotenceKey = crypto.randomUUID();
        // Use external API endpoint (YooKassa uses official URL always)
        const response = await fetch("https://api.yookassa.ru/v3/payments", {
          method: "POST",
          headers: {
            "Authorization": `Basic ${basicAuth}`,
            "Idempotence-Key": idempotenceKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            amount: {
              value: (order as any).price.toFixed(2),
              currency: "RUB"
            },
            capture: true,
            confirmation: {
              type: "redirect",
              return_url: returnUrl
            },
            description: `Оплата услуги CRYTEAM: ${(order as any).service_name} (Заказ №${id})`,
            metadata: {
              order_id: String(id),
              user_email: user.email
            }
          })
        });

        const data: any = await response.json();
        if (response.ok && data.id && data.confirmation && data.confirmation.confirmation_url) {
          db.prepare("UPDATE orders SET yookassa_payment_id = ? WHERE id = ?").run(data.id, id);
          res.json({ success: true, redirect_url: data.confirmation.confirmation_url });
          return;
        } else {
          console.error("YooKassa API Response Error details:", data);
          const errMsg = data.description || data.message || "Ошибка API YooKassa (Неверные ключи доступа)";
          res.status(400).json({ error: errMsg });
          return;
        }
      } catch (err: any) {
        console.error("YooKassa API connection error:", err);
        res.status(500).json({ error: `Сбой соединения с сервером ЮKassa: ${err.message}` });
        return;
      }
    } else {
      res.status(400).json({ error: "Эквайринг ЮKassa не настроен или ключи API не активированы в админ-панели." });
      return;
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Ошибка инициализации платежа ЮKassa" });
  }
});

// Manual YooKassa status verifier for missing webhooks in local previews
app.post("/api/orders/:id/yookassa-check", authenticateUser, async (req, res) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;

    const orderQuery = user.role === "admin" 
      ? db.prepare("SELECT * FROM orders WHERE id = ?") 
      : db.prepare("SELECT * FROM orders WHERE id = ? AND client_email = ?");
    
    const order = user.role === "admin" ? orderQuery.get(Number(id)) : orderQuery.get(Number(id), user.email);
    if (!order) {
      res.status(404).json({ error: "Заказ не найден" });
      return;
    }

    if ((order as any).billing_status === "paid") {
      res.json({ success: true, status: "paid" }); // Already paid via webhook or other means
      return;
    }

    const yookassaPaymentId = (order as any).yookassa_payment_id;
    if (!yookassaPaymentId) {
      res.json({ success: true, status: "unpaid" }); // Wasn't paid through YooKassa or id lost
      return;
    }

    const gateway = db.prepare("SELECT * FROM payment_gateways WHERE provider = 'yookassa' LIMIT 1").get() as any;
    const shopId = gateway?.merchant_id ? gateway.merchant_id.trim() : "";
    const secretKey = gateway?.api_key ? gateway.api_key.trim() : "";
    
    if (gateway && gateway.is_enabled === 1 && shopId && secretKey) {
      const basicAuth = Buffer.from(`${shopId}:${secretKey}`).toString("base64");
      
      const response = await fetch(`https://api.yookassa.ru/v3/payments/${yookassaPaymentId}`, {
        method: "GET",
        headers: {
          "Authorization": `Basic ${basicAuth}`,
          "Content-Type": "application/json"
        }
      });

      const paymentData: any = await response.json();
      
      if (response.ok && paymentData && paymentData.status === "succeeded") {
        // Synthesise the same events as webhook
        const payReport = `Оплата успешно зачислена через онлайн-кассу ЮKassa. Архитектура утверждена, инициировано базовое кодирование.`;

        db.prepare(`
          UPDATE orders 
          SET billing_status = 'paid', status = 'in_progress', progress = 10, automated_report = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(payReport, id);

        db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
          .run(
            (order as any).client_email,
            "Платеж зачислен системой ЮKassa",
            `Эквайринг зарегистрировал платеж на сумму ${(order as any).price.toLocaleString("ru-RU")} руб. по заказу #${id}. Началась разработка сайта студией.`
          );

        const admin = db.prepare("SELECT email FROM users WHERE role = 'admin' LIMIT 1").get() as { email: string } | undefined;
        if (admin) {
          db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
            .run(
              admin.email,
              "Поступила оплата заказа (ЮKassa)",
              `Клиент ${(order as any).client_name} (${(order as any).client_email}) оплатил проект "${(order as any).service_name}" на сумму ${(order as any).price.toLocaleString("ru-RU")} руб.`
            );
        }

        const payMsg = `<b>💳 Получена оплата заказа #${id} (ЮKassa)!</b>\n\n<b>Заказчик:</b> ${(order as any).client_name} (${(order as any).client_email})\n<b>Проект:</b> ${(order as any).service_name}\n<b>Сумма платежа:</b> ${(order as any).price.toLocaleString("ru-RU")} ₽\n<b>Статус проекта:</b> В разработке (10%)`;
        sendTelegramNotification(payMsg);

        res.json({ success: true, status: "paid" });
        return;
      } else {
        res.json({ success: true, status: paymentData.status === "succeeded" ? "paid" : "unpaid" });
        return;
      }
    } else {
       res.json({ success: true, status: "unpaid" });
       return;
    }
  } catch (error) {
    console.error("YooKassa manual check error:", error);
    res.json({ success: false, status: "unknown" });
  }
});

// Official Webhook processor from YooKassa
app.post("/api/payments/yookassa-webhook", (req, res) => {
  try {
    const { event, object } = req.body;
    console.log("Received YooKassa webhook:", event, object?.id);

    if (event === "payment.succeeded" && object && object.metadata && object.metadata.order_id) {
      const orderId = Number(object.metadata.order_id);
      const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as any;
      
      if (order && order.billing_status !== "paid") {
        const payReport = `Оплата успешно зачислена через онлайн-кассу ЮKassa. Архитектура утверждена, инициировано базовое кодирование.`;

        db.prepare(`
          UPDATE orders 
          SET billing_status = 'paid', status = 'in_progress', progress = 10, automated_report = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(payReport, orderId);

        // Client notification
        db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
          .run(
            order.client_email,
            "Платеж зачислен системой ЮKassa",
            `Эквайринг зарегистрировал платеж на сумму ${order.price.toLocaleString("ru-RU")} руб. по заказу #${orderId}. Началась разработка сайта студией.`
          );

        // Notify admins of successful payment
        const admins = db.prepare("SELECT email FROM users WHERE role = 'admin'").all() as { email: string }[];
        for (const admin of admins) {
          db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
            .run(
              admin.email,
              "Платеж YooKassa (Webhook) получен",
              `WebHook: Клиент ${order.client_name} успешно оплатил проект "${order.service_name}" на сумму ${order.price.toLocaleString("ru-RU")} руб. Транзакция: ${object.id}`
            );
        }

        // Send Telegram Notification
        const payMsg = `<b>💳 [Webhook] Получена оплата заказа #${orderId} (ЮKassa)!</b>\n\n<b>Заказчик:</b> ${order.client_name} (${order.client_email})\n<b>Проект:</b> ${order.service_name}\n<b>Сумма платежа:</b> ${order.price.toLocaleString("ru-RU")} ₽\n<b>Транзакция ЮK:</b> ${object.id}\n<b>Провайдер:</b> ЮKassa`;
        sendTelegramNotification(payMsg);
      }
    }
    res.status(200).send("OK");
  } catch (err) {
    console.error("YooKassa Webhook processing error:", err);
    res.status(500).send("Internal Server Error");
  }
});

// Update order status/progress and auto-generate reports (Admin Only)
app.put("/api/orders/:id/status", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { status, progress, custom_report, price, billing_status, requires_payment_approval, is_payment_approved } = req.body;

    if (!status || isNaN(progress)) {
      res.status(400).json({ error: "Укажите статус и прогресс от 0 до 100" });
      return;
    }

    const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(Number(id)) as any;
    if (!order) {
      res.status(404).json({ error: "Заказ не найден" });
      return;
    }

    // Auto reporting generation logic based on status and progress
    let report = custom_report || "";
    if (!report) {
      if (status === "in_progress") {
        report = `Разработка идет полным ходом (Прогресс: ${progress}%).`;
      } else if (status === "completed") {
        report = `Разработка успешно завершена в полном объеме! Проект готов (Прогресс: 100%).`;
      } else if (status === "cancelled") {
        report = `Проект заморожен или отменен.`;
      } else {
        report = `Текущий статус - ${status}, Прогресс - ${progress}%.`;
      }
    }

    const updatePrice = price !== undefined ? Number(price) : order.price;
    const updateBillingStatus = billing_status || order.billing_status;
    const reqApproval = requires_payment_approval !== undefined ? Number(requires_payment_approval) : order.requires_payment_approval;
    const isApproved = is_payment_approved !== undefined ? Number(is_payment_approved) : order.is_payment_approved;

    db.prepare(`
      UPDATE orders 
      SET status = ?, progress = ?, automated_report = ?, price = ?, billing_status = ?, requires_payment_approval = ?, is_payment_approved = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(status, Number(progress), report, updatePrice, updateBillingStatus, reqApproval, isApproved, Number(id));

    // Notify user
    const statusTextMap: Record<string, string> = {
      pending: "На согласовании",
      accepted: "Принят в работу",
      in_progress: "В разработке",
      testing: "Тестирование",
      completed: "Завершён",
      delivered: "Передан клиенту",
      cancelled: "Отменён"
    };

    db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
      .run(
        order.client_email,
        "Обновление статуса проекта!",
        `Статус вашего проекта "${order.service_name}" изменен на: [${statusTextMap[status] || status}]. Ознакомьтесь с отчетом в кабинете.`
      );

    // Send Telegram Notification to admin on update
    const updateMsg = `<b>🔄 Обновление заказа #${id}!</b>\n\n<b>Проект:</b> ${order.service_name}\n<b>Клиент:</b> ${order.client_name}\n<b>Новый статус:</b> ${statusTextMap[status] || status}\n<b>Прогресс:</b> ${progress}%\n<b>Отчет для клиента:</b> ${report}`;
    sendTelegramNotification(updateMsg);

    // Send Telegram Notification to client
    const clientMsg = `<b>🔄 Статус сборки обновлен! (#${id})</b>\n\n<b>Проект:</b> ${order.service_name}\n<b>Новый этап:</b> ${statusTextMap[status] || status}\n<b>Журнал релиза:</b> ${report}\n\nСледите за изменениями в личном кабинете.`;
    const clientUser = db.prepare("SELECT id FROM users WHERE email = ?").get(order.client_email) as any;
    if (clientUser) {
       sendClientTelegramNotification(clientUser.id, clientMsg);
    }

    res.json({ success: true, report, status, progress });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось обновить статус заказа" });
  }
});


// 3.5 Admin User Accounts Management
app.get("/api/admin/users", authenticateUser, requireAdmin, (req, res) => {
  try {
    const users = db.prepare("SELECT id, email, name, role, created_at FROM users ORDER BY id DESC").all();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить зарегистрированных пользователей" });
  }
});

app.post("/api/admin/users", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { email, name, password, role } = req.body;
    if (!email || !name || !password || !role) {
      res.status(400).json({ error: "Пожалуйста, заполните все поля (email, имя, пароль, роль)" });
      return;
    }

    const processedEmail = email.toLowerCase().trim();
    if (password.length < 6) {
      res.status(400).json({ error: "Длина пароля должна быть не менее 6 символов" });
      return;
    }

    // Check if user already exists
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(processedEmail);
    if (existing) {
      res.status(400).json({ error: "Пользователь с таким email уже зарегистрирован" });
      return;
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);

    db.prepare(`
      INSERT INTO users (email, name, password_hash, salt, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(processedEmail, name.trim(), passwordHash, salt, role);

    // Create a welcome notification for this user
    db.prepare("INSERT INTO notifications (user_email, title, message) VALUES (?, ?, ?)")
      .run(
        processedEmail,
        "Ваш личный кабинет CRYTEAM готов!",
        `Здравствуйте, ${name}! Администратор студии создал для вас учетную запись. Роль: ${role === "admin" ? "Администратор" : "Клиент"}. Вы можете войти в систему, используя ваш email и сгенерированный пароль.`
      );

    res.status(201).json({
      email: processedEmail,
      name: name.trim(),
      role,
      created_at: new Date().toISOString()
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось создать учетную запись" });
  }
});

app.delete("/api/admin/users/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const targetUser = db.prepare("SELECT email FROM users WHERE id = ?").get(Number(id)) as { email: string } | undefined;
    if (!targetUser) {
      res.status(404).json({ error: "Учетная запись не найдена" });
      return;
    }

    if (targetUser.email === "admin@cryteam.ru") {
      res.status(400).json({ error: "Нельзя удалить учетную запись системного администратора admin@cryteam.ru" });
      return;
    }

    db.prepare("DELETE FROM users WHERE id = ?").run(Number(id));
    res.json({ success: true, id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: "Не удалось удалить учетную запись" });
  }
});


// 4. Notifications Endpoints
app.get("/api/notifications", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    const list = db.prepare("SELECT * FROM notifications WHERE user_email = ? ORDER BY id DESC").all(user.email);
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: "Ошибка загрузки уведомлений" });
  }
});

app.post("/api/notifications/:id/read", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;
    db.prepare("UPDATE notifications SET read = 1 WHERE id = ? AND user_email = ?").run(Number(id), user.email);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не удалось обновить уведомление" });
  }
});

app.post("/api/notifications/clear", authenticateUser, (req, res) => {
  try {
    const user = (req as any).user;
    db.prepare("UPDATE notifications SET read = 1 WHERE user_email = ?").run(user.email);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не удалось очистить уведомления" });
  }
});


// 5. Portfolio Endpoints
app.get("/api/portfolio", (req, res) => {
  try {
    const list = db.prepare("SELECT * FROM portfolio ORDER BY id DESC").all();
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: "Ошибка загрузки портфолио" });
  }
});

app.post("/api/portfolio", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { title, description, category, image_url, client_name, link } = req.body;
    if (!title || !description || !category || !image_url) {
      res.status(400).json({ error: "Пожалуйста, укажите название, описание, категорию и ссылку на картинку" });
      return;
    }

    const insert = db.prepare(`
      INSERT INTO portfolio (title, description, category, image_url, client_name, link)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = insert.run(
      title.trim(),
      description.trim(),
      category.trim(),
      image_url.trim(),
      client_name ? client_name.trim() : null,
      link ? link.trim() : null
    );

    res.status(201).json({
      id: result.lastInsertRowid,
      title,
      description,
      category,
      image_url,
      client_name,
      link,
      created_at: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: "Не удалось добавить работу в портфолио" });
  }
});

app.delete("/api/portfolio/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare("DELETE FROM portfolio WHERE id = ?").run(Number(id));

    if (result.changes === 0) {
      res.status(404).json({ error: "Работа не найдена" });
      return;
    }

    res.json({ success: true, id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: "Не удалось удалить работу из портфолио" });
  }
});

app.put("/api/portfolio/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, category, image_url, client_name, link } = req.body;
    
    if (!title || !description || !category || !image_url) {
      res.status(400).json({ error: "Пожалуйста, укажите название, описание, категорию и ссылку на картинку" });
      return;
    }

    const result = db.prepare(`
      UPDATE portfolio 
      SET title = ?, description = ?, category = ?, image_url = ?, client_name = ?, link = ?
      WHERE id = ?
    `).run(title, description, category, image_url, client_name || null, link || null, Number(id));

    if (result.changes === 0) {
      res.status(404).json({ error: "Работа не найдена" });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Не удалось обновить работу" });
  }
});

// --- PAYMENT GATEWAY ROUTES ---
app.get("/api/payment-gateways", (req, res) => {
  try {
    const gateways = db.prepare("SELECT id, name, provider, description FROM payment_gateways WHERE is_enabled = 1").all();
    res.json(gateways);
  } catch (error) {
    console.error("Error fetching gateways:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.get("/api/admin/payment-gateways", authenticateUser, requireAdmin, (req, res) => {
  try {
    const gateways = db.prepare("SELECT * FROM payment_gateways").all();
    res.json(gateways);
  } catch (error) {
    console.error("Error fetching admin gateways:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.put("/api/admin/payment-gateways/:id", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { is_enabled, merchant_id, api_key, name, description } = req.body;
    
    db.prepare(`
      UPDATE payment_gateways 
      SET is_enabled = ?, merchant_id = ?, api_key = ?, name = ?, description = ?
      WHERE id = ?
    `).run(is_enabled ? 1 : 0, merchant_id || null, api_key || null, name, description, id);
    
    res.json({ success: true });
  } catch (error) {
    console.error("Error updating gateway:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});


// --- IMPORT / EXPORT ROUTES ---
app.get("/api/admin/export", authenticateUser, requireAdmin, (req, res) => {
  try {
    const users = db.prepare("SELECT * FROM users").all();
    const services = db.prepare("SELECT * FROM services").all();
    const orders = db.prepare("SELECT * FROM orders").all();
    const notifications = db.prepare("SELECT * FROM notifications").all();
    const portfolio = db.prepare("SELECT * FROM portfolio").all();
    const settings = db.prepare("SELECT * FROM settings").all();
    const payment_gateways = db.prepare("SELECT * FROM payment_gateways").all();
    const technologies = db.prepare("SELECT * FROM technologies").all();
    const ad_integrations = db.prepare("SELECT * FROM ad_integrations").all();

    res.json({
      metadata: {
        exported_at: new Date().toISOString(),
        version: "2.1"
      },
      users,
      services,
      orders,
      notifications,
      portfolio,
      settings,
      payment_gateways,
      technologies,
      ad_integrations
    });
  } catch (error: any) {
    console.error("Export error:", error);
    res.status(500).json({ error: "Ошибка при экспорте данных: " + error.message });
  }
});

app.post("/api/admin/import", authenticateUser, requireAdmin, (req, res) => {
  try {
    const { users, services, orders, notifications, portfolio, settings, payment_gateways, technologies, ad_integrations } = req.body;
    
    // Disable foreign keys temporarily during the import transaction to avoid cascade deletion or constraint failures
    db.pragma("foreign_keys = OFF");

    try {
      db.transaction(() => {
        // 1. Settings
        if (settings && Array.isArray(settings)) {
          db.prepare("DELETE FROM settings").run();
          const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
          for (const s of settings) {
            if (s.key && s.value !== undefined) {
               stmt.run(s.key, String(s.value));
            }
          }
        }
        
        // 2. Users
        if (users && Array.isArray(users)) {
          db.prepare("DELETE FROM users").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO users (id, email, name, password_hash, salt, role, created_at, telegram_client_chat_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const u of users) {
             stmt.run(
               u.id !== undefined ? u.id : null,
               u.email,
               u.name || "Пользователь",
               u.password_hash || "",
               u.salt || "",
               u.role || "client",
               u.created_at || new Date().toISOString(),
               u.telegram_client_chat_id || null
             );
          }
        }

        // 3. Services
        if (services && Array.isArray(services)) {
          db.prepare("DELETE FROM services").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO services (id, name, description, price, category, delivery_days, price_type, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const s of services) {
             stmt.run(
               s.id !== undefined ? s.id : null,
               s.name,
               s.description || "",
               Number(s.price || 0),
               s.category || "Разработка",
               Number(s.delivery_days || 1),
               s.price_type || "budget",
               s.is_active === 0 || s.is_active === false ? 0 : 1
             );
          }
        }

        // 4. Orders
        if (orders && Array.isArray(orders)) {
          db.prepare("DELETE FROM orders").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO orders (
              id, client_email, client_name, service_id, service_name, price, 
              status, progress, automated_report, billing_status, created_at, updated_at, 
              yookassa_payment_id, requires_payment_approval, is_payment_approved
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const o of orders) {
             stmt.run(
               o.id !== undefined ? o.id : null,
               o.client_email,
               o.client_name || "Клиент",
               o.service_id !== undefined ? o.service_id : null,
               o.service_name || "",
               Number(o.price || 0),
               o.status || "pending",
               Number(o.progress || 0),
               o.automated_report || "",
               o.billing_status || "unpaid",
               o.created_at || new Date().toISOString(),
               o.updated_at || new Date().toISOString(),
               o.yookassa_payment_id || null,
               o.requires_payment_approval !== undefined ? Number(o.requires_payment_approval) : 0,
               o.is_payment_approved !== undefined ? Number(o.is_payment_approved) : 0
             );
          }
        }

        // 5. Notifications
        if (notifications && Array.isArray(notifications)) {
          db.prepare("DELETE FROM notifications").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO notifications (id, user_email, title, message, read, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `);
          for (const n of notifications) {
             stmt.run(
               n.id !== undefined ? n.id : null,
               n.user_email,
               n.title || "",
               n.message || "",
               n.read !== undefined ? Number(n.read) : 0,
               n.created_at || new Date().toISOString()
             );
          }
        }

        // 6. Portfolio
        if (portfolio && Array.isArray(portfolio)) {
          db.prepare("DELETE FROM portfolio").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO portfolio (id, title, description, category, image_url, client_name, link, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const p of portfolio) {
             stmt.run(
               p.id !== undefined ? p.id : null,
               p.title,
               p.description || "",
               p.category || "",
               p.image_url || "",
               p.client_name || null,
               p.link || null,
               p.created_at || new Date().toISOString()
             );
          }
        }

        // 7. Payment Gateways
        if (payment_gateways && Array.isArray(payment_gateways)) {
          db.prepare("DELETE FROM payment_gateways").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO payment_gateways (id, name, is_enabled, merchant_id, api_key, provider, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `);
          for (const g of payment_gateways) {
             stmt.run(
               g.id,
               g.name || "",
               g.is_enabled !== undefined ? Number(g.is_enabled) : 1,
               g.merchant_id || null,
               g.api_key || null,
               g.provider || "yookassa",
               g.description || null
             );
          }
        }

        // 8. Technologies (старые бэкапы без этого поля не трогают текущий список)
        if (technologies && Array.isArray(technologies)) {
          db.prepare("DELETE FROM technologies").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO technologies (id, name, category, version, description, icon, sort_order, is_visible)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const t of technologies) {
            const parsed = parseTechnologyBody(t);
            if (!parsed.value) continue;
            const v = parsed.value;
            stmt.run(t.id !== undefined ? t.id : null, v.name, v.category, v.version, v.description, v.icon, v.sort_order, v.is_visible);
          }
        }

        // 9. Ad integrations: конфиг снова проходит ту же проверку, что и при ручном добавлении
        if (ad_integrations && Array.isArray(ad_integrations)) {
          db.prepare("DELETE FROM ad_integrations").run();
          const stmt = db.prepare(`
            INSERT OR REPLACE INTO ad_integrations (id, provider, name, is_enabled, config, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `);
          for (const a of ad_integrations) {
            let cfg: any = a.config;
            if (typeof cfg === "string") {
              try { cfg = JSON.parse(cfg); } catch { cfg = {}; }
            }
            const parsed = parseAdBody({ ...a, config: cfg });
            if (!parsed.value) continue;
            const v = parsed.value;
            stmt.run(a.id !== undefined ? a.id : null, v.provider, v.name, v.is_enabled, v.config, a.created_at || new Date().toISOString());
          }
        }
      })();
    } finally {
      db.pragma("foreign_keys = ON");
    }
    
    res.json({ success: true });
  } catch (error: any) {
    console.error("Import error:", error);
    res.status(500).json({ error: "Ошибка при импорте данных: " + error.message });
  }
});

/* --- VITE AND STATIC ASSETS HANDLER --- */
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CRYTEAM Studio server is running on http://localhost:${PORT}`);
  });
}

startServer();
