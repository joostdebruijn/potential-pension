# =====================================================================
#  Potential Pension – productie-image
#  Bouwen:  docker build -t potential-pension .
#  Draaien: zie docker-compose.yml en README.md
# =====================================================================
ARG NODE_VERSION=22

# ---- afhankelijkheden (alleen productie) ----------------------------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ---- runtime ---------------------------------------------------------
FROM node:${NODE_VERSION}-alpine
LABEL org.opencontainers.image.title="Potential Pension" \
      org.opencontainers.image.description="Educatieve multiplayer browsergame (CBR Potentialprogramma)"

# tini zorgt dat SIGTERM netjes bij Node aankomt (spelstatus wordt dan bewaard)
RUN apk add --no-cache tini

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/app/data

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY shared ./shared
COPY content ./content
COPY public ./public

# Code is van root (alleen-lezen voor de app); alleen /app/data is schrijfbaar
RUN mkdir -p /app/data && chown node:node /app/data
USER node

EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server/index.js"]
