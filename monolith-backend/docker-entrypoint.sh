#!/bin/sh
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

echo "Starting NestJS..."
exec node dist/apps/api/main.js