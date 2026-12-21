#!/bin/sh
# Restores the task database from a dump in the "backups" volume.
#
#   restore.sh                  use the newest dump
#   restore.sh <file name>      use a given dump, e.g. taskmanager-20261219-160000.dump
#
# --clean drops the existing tables first, so the database ends up exactly
# as it was when the dump was made.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"

if [ $# -gt 0 ]; then
    file="$BACKUP_DIR/$(basename "$1")"
else
    file="$(ls -1t "$BACKUP_DIR"/*.dump 2>/dev/null | head -n 1)"
fi

if [ -z "$file" ] || [ ! -f "$file" ]; then
    echo "[restore] no dump found in $BACKUP_DIR (run: backup.sh once)" >&2
    exit 1
fi

echo "[restore] restoring $file into database '$PGDATABASE' on host '$PGHOST'"
pg_restore --clean --if-exists --no-owner -d "$PGDATABASE" "$file"
echo "[restore] done"
