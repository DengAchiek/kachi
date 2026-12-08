FROM --platform=linux/amd64 node:22-alpine

RUN apk add --no-cache ca-certificates

WORKDIR /app
COPY server/index.mjs ./server/index.mjs
COPY server/data-store.mjs ./server/data-store.mjs
COPY cloudflare/container-start.sh ./container-start.sh
RUN chmod +x ./container-start.sh

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    API_PORT=4173 \
    KACHI_DATA_DIR=/app/data

EXPOSE 4173
CMD ["/bin/sh", "/app/container-start.sh"]
