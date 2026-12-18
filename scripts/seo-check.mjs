#!/usr/bin/env node
// Бесплатная SEO-проверка без токенов и сторонних сервисов.
// Использование: node scripts/seo-check.mjs http://localhost:3000
// Код выхода 1, если есть ошибки (warn не валит проверку).
import { appendFileSync } from "node:fs";

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const results = [];
const add = (level, name, detail = "") => results.push({ level, name, detail });

async function get(path) {
  const res = await fetch(base + path, { redirect: "follow" });
  return { status: res.status, type: res.headers.get("content-type") || "", text: await res.text() };
}

const meta = (html, re) => (html.match(re) || [])[1]?.trim();

// ---- Главная страница ----
const home = await get("/");
if (home.status !== 200) add("error", "Главная отвечает 200", `получено ${home.status}`);
const html = home.text;

const title = meta(html, /<title>([^<]*)<\/title>/i);
if (!title) add("error", "Есть <title>");
else if (title.length < 20) add("warn", "Длина <title> 30–65 симв.", `сейчас «${title}» (${title.length})`);
else add("ok", "<title>", title);

const desc = meta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
if (!desc) add("error", "Есть meta description");
else if (desc.length < 70 || desc.length > 170) add("warn", "Длина description 70–160 симв.", `${desc.length}`);
else add("ok", "meta description");

const lang = meta(html, /<html[^>]+lang=["']([^"']+)["']/i);
if (lang !== "ru") add("warn", "html lang=\"ru\"", `сейчас «${lang}»`);
else add("ok", "html lang=ru");

if (!/<link[^>]+rel=["']canonical["']/i.test(html)) add("warn", "Есть canonical");
else add("ok", "canonical");

for (const p of ["og:title", "og:description", "og:image", "og:url"]) {
  if (!new RegExp(`property=["']${p}["']`, "i").test(html)) add("warn", `Open Graph ${p}`);
  else add("ok", `Open Graph ${p}`);
}
if (!/name=["']viewport["']/i.test(html)) add("error", "meta viewport");
if (!/application\/ld\+json/i.test(html)) add("warn", "Структурированные данные JSON-LD (Organization)");
if (!/<h1[\s>]/i.test(html)) add("warn", "h1 в статичном HTML (контент рисуется JS — боты без JS его не видят)");
if (/<div id="root"><\/div>/.test(html) && !/<noscript>[^<]{20,}/i.test(html.replace(/<noscript>\s*<iframe[\s\S]*?<\/noscript>/gi, "")))
  add("warn", "Контент только через JS: нет prerender/SSR и текстового <noscript>");

// ---- robots.txt ----
const robots = await get("/robots.txt");
if (robots.status !== 200 || !robots.type.includes("text/plain"))
  add("error", "/robots.txt отдаётся как text/plain", `status ${robots.status}, ${robots.type}`);
else {
  const sm = robots.text.match(/^Sitemap:\s*(\S+)/im)?.[1];
  if (!sm) add("warn", "Sitemap указан в robots.txt");
  else if (!/^https?:\/\//.test(sm)) add("error", "Sitemap в robots.txt — абсолютный URL", sm);
  else add("ok", "robots.txt + Sitemap");
  if (/Disallow:\s*\/\*\?/i.test(robots.text)) add("warn", "Disallow: /*? блокирует URL с параметрами (в т.ч. ?yookassa_status)");
}

// ---- sitemap.xml ----
const sm = await get("/sitemap.xml");
if (sm.status !== 200 || !/xml/.test(sm.type)) add("error", "/sitemap.xml отдаётся как XML", `status ${sm.status}, ${sm.type}`);
else {
  const locs = [...sm.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!locs.length) add("error", "В sitemap есть <loc>");
  else add("ok", `sitemap: ${locs.length} URL`);
  if (locs.some((l) => l.includes("#"))) add("warn", "В sitemap нет URL с #");
}

// ---- API-живость ----
const info = await get("/api/info");
add(info.status === 200 ? "ok" : "error", "/api/info отвечает", `status ${info.status}`);

// ---- Отчёт ----
const icon = { ok: "✅", warn: "⚠️", error: "❌" };
const lines = results.map((r) => `${icon[r.level]} ${r.name}${r.detail ? " — " + r.detail : ""}`);
const errors = results.filter((r) => r.level === "error").length;
const warns = results.filter((r) => r.level === "warn").length;
const summary = `## SEO-проверка\n\n**Ошибок: ${errors}, предупреждений: ${warns}**\n\n${lines.map((l) => "- " + l).join("\n")}\n`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
process.exit(errors ? 1 : 0);
