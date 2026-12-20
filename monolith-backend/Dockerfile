# syntax=docker/dockerfile:1

FROM node:25-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

COPY nest-cli.json tsconfig*.json webpack.config.js ./
COPY apps ./apps/
COPY libs ./libs/

ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npx prisma generate
RUN npx nest build


FROM node:25-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci --omit=dev \
    && npm install -g prisma@5.22.0 \
    && npm cache clean --force

COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/dist ./dist

COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

USER node
EXPOSE 8080

CMD ["./docker-entrypoint.sh"]