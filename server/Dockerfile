# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app

# Manifestes pour profiter du cache des dépendances.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci

# Sources nécessaires (shared + server).
COPY shared ./shared
COPY server ./server
RUN npm run build:shared && npm run build:server

# ---------- runtime ----------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci --omit=dev

COPY --from=build /app/shared/dist ./shared/dist
COPY --from=build /app/server/dist ./server/dist

WORKDIR /app/server
EXPOSE 3001
CMD ["node", "dist/index.js"]
