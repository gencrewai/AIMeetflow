#!/bin/bash
# Backup meetflow_dev to ./backups/
# Usage: ./scripts/backup-db.sh
set -euo pipefail
DB_NAME="${DB_NAME:-meetflow_dev}"
DB_USER="${DB_USER:-postgres}"
DB_HOST="${DB_HOST:-localhost}"
BACKUP_DIR="./backups"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTPUT="$BACKUP_DIR/meetflow_${TIMESTAMP}.sql"
echo "→ Backing up $DB_NAME to $OUTPUT"
pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" > "$OUTPUT"
echo "✓ Backup complete: $OUTPUT"
