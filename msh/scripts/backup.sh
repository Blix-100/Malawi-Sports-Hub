#!/usr/bin/env bash
# Logical backup of the database. Usage: SUPABASE_DB_URL="postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres" ./scripts/backup.sh
# Supabase also provides managed daily backups (and point-in-time recovery on paid plans). Enable them in Project Settings -> Database -> Backups.
set -euo pipefail
: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL}"
mkdir -p backups
pg_dump "$SUPABASE_DB_URL" --no-owner --format=custom --file="backups/msh-$(date -u +%Y%m%dT%H%M%SZ).dump"
echo "Backup written to ./backups"
