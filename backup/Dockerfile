# Backup image: a small Alpine Linux with only the PostgreSQL client tools
# (pg_dump, pg_restore, psql). Version 17 matches the database server.
FROM alpine:3.22

RUN apk add --no-cache postgresql17-client \
 && addgroup -S backup && adduser -S -G backup backup \
 && mkdir -p /backups && chown backup:backup /backups

COPY backup.sh restore.sh /usr/local/bin/
# Strip Windows line endings in case the files were edited on Windows,
# then make the scripts executable.
RUN sed -i 's/\r$//' /usr/local/bin/backup.sh /usr/local/bin/restore.sh \
 && chmod +x /usr/local/bin/backup.sh /usr/local/bin/restore.sh

# Run as an unprivileged user. A new named volume mounted on /backups copies
# this folder's owner, so the user can write dumps there.
USER backup

ENTRYPOINT ["backup.sh"]
