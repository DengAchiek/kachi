#!/bin/sh
set -eu

mkdir -p "$KACHI_DATA_DIR/uploads"
exec node /app/server/index.mjs
