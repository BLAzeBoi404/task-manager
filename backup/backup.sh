#!/bin/sh
# Backup service: dumps the task database into the "backups" volume.
#
#   backup.sh          run forever, one dump every BACKUP_INTERVAL_SECONDS
#   backup.sh once     make one dump now and exit (used in the demo)
#
# Connection settings come from PGHOST, PGUSER, PGPASSWORD and PGDATABASE.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
INTERVAL="${BACKUP_INTERVAL_SECONDS:-3600}"
KEEP="${BACKUP_KEEP:-24}"

mkdir -p "$BACKUP_DIR"

make_backup() {
    stamp="$(date -u +%Y%m%d-%H%M%S)"
    file="$BACKUP_DIR/${PGDATABASE}-${stamp}.dump"
    # -Fc = PostgreSQL custom format: compressed, restored with pg_restore.
    if pg_dump -Fc --no-owner -f "$file.partial"; then
        mv "$file.partial" "$file"
        echo "[backup] $(date -u +%FT%TZ) saved $file ($(du -h "$file" | cut -f1))"
    else
        rm -f "$file.partial"
        echo "[backup] $(date -u +%FT%TZ) FAILED, will retry at the next run" >&2
        return 1
    fi
    # Keep only the newest $KEEP dumps.
    ls -1t "$BACKUP_DIR"/*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do
        rm -f "$old"
        echo "[backup] removed old dump $old"
    done
}

if [ "${1:-}" = "once" ]; then
    make_backup
    exit $?
fi

# The container stops with SIGTERM. Sleeping in the background and waiting on it
# lets the shell react to the signal at once instead of after the sleep ends.
trap 'echo "[backup] stopping"; exit 0' TERM INT

echo "[backup] started: database '$PGDATABASE' on host '$PGHOST', every ${INTERVAL}s, keeping $KEEP dumps"
while true; do
    make_backup || true
    sleep "$INTERVAL" &
    wait $!
done
