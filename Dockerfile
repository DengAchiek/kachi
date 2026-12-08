FROM --platform=linux/amd64 node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM --platform=linux/amd64 node:22-alpine

RUN apk add --no-cache ca-certificates

WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/cloudflare/container-start.sh ./container-start.sh
RUN chmod +x ./container-start.sh

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    API_PORT=4173 \
    KACHI_DATA_DIR=/app/data

EXPOSE 4173
CMD ["/bin/sh", "/app/container-start.sh"]
