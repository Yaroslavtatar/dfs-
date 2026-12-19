# syntax=docker/dockerfile:1

# ---------- Stage 1: build ----------
# Debian 12 (bookworm): bullseye (Debian 11) снят с поддержки, его security-зеркало отдаёт 404.
# Полный (не slim) образ уже содержит python3, make, g++ — apt-get не нужен совсем.
FROM node:20-bookworm AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Оставляем в node_modules только production-зависимости (вместе со скомпилированным better-sqlite3)
RUN npm prune --omit=dev

# ---------- Stage 2: runtime ----------
# Та же версия Debian, что и в builder, чтобы нативный модуль better-sqlite3 совпадал по glibc/ABI.
FROM node:20-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/cryteam.db

# Готовые node_modules из builder — повторная установка и компиляторы в рантайме не нужны
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

# Каталог для SQLite. В Coolify смонтируйте сюда Persistent Storage: /data
RUN mkdir -p /data && chown -R node:node /data /app

USER node

EXPOSE 3000

CMD ["node", "dist/server.cjs"]
