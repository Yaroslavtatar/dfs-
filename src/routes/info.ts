import express from "express";

export const infoRouter = express.Router();

infoRouter.get("/help", (req, res) => {
  res.json({
    status: "ok",
    message: "Добро пожаловать в справочный центр CRYTEAM API. Для получения поддержки напишите нам на почту info@cryteam.ru или обратитесь к администратору.",
    endpoints: [
      { method: "GET", path: "/api/help", description: "Справка по API" },
      { method: "GET", path: "/api/info", description: "Информация о сервере" },
      { method: "GET", path: "/api/services", description: "Каталог услуг" },
      { method: "GET", path: "/api/orders", description: "Список заказов (требуется авторизация)" }
    ]
  });
});

infoRouter.get("/info", (req, res) => {
  res.json({
    status: "ok",
    version: "1.0.0",
    name: "CRYTEAM Backend Server",
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});
