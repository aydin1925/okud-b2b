#!/bin/sh
# Filoskope yedekleme — veritabanı dökümü + yüklenen belgeler.
#
# NEDEN: uploads/ git'te değil (.gitignore — KVKK). Yani ehliyet, sağlık raporu,
# adli sicil gibi belgelerin TEK kopyası sunucunun diskinde. Disk giderse hepsi gider.
#
# Kurulum (Linux sunucu, günlük 02:30):
#   chmod +x scripts/backup.sh
#   crontab -e
#   30 2 * * * /var/www/filoskope/scripts/backup.sh >> /var/log/filoskope-backup.log 2>&1
#
# Yedekler SUNUCU DIŞINA da kopyalanmalı (rsync / S3 / başka bir makine).
# Aynı diskteki yedek, disk arızasına karşı yedek değildir.

set -eu

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${FILOSKOPE_BACKUP_DIR:-/var/backups/filoskope}"
KEEP_DAYS="${FILOSKOPE_BACKUP_KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d_%H%M%S)"

# .env'den DB bilgilerini oku (export etmeden, satır satır).
ENV_FILE="$APP_DIR/.env"
if [ ! -f "$ENV_FILE" ]; then
  echo "HATA: $ENV_FILE yok."
  exit 1
fi

get_env() {
  # KEY=value satırını bulur, tırnakları soyar, ilk eşleşmeyi döner.
  sed -n "s/^$1=//p" "$ENV_FILE" | head -1 | sed 's/^"//; s/"$//; s/^'\''//; s/'\''$//'
}

DB_HOST="$(get_env DB_HOST)"
DB_PORT="$(get_env DB_PORT)"
DB_USER="$(get_env DB_USER)"
DB_PASSWORD="$(get_env DB_PASSWORD)"
DB_NAME="$(get_env DB_NAME)"

: "${DB_HOST:=localhost}"
: "${DB_PORT:=3306}"

if [ -z "${DB_NAME:-}" ] || [ -z "${DB_USER:-}" ]; then
  echo "HATA: .env icinde DB_NAME veya DB_USER bulunamadi."
  exit 1
fi

mkdir -p "$BACKUP_DIR"

# --- 1) Veritabanı -----------------------------------------------------------
# Parola komut satirinda gorunmesin diye gecici bir defaults dosyasi kullaniyoruz
# (ps cikitisinda --password=... herkese gorunur).
CNF="$(mktemp)"
chmod 600 "$CNF"
trap 'rm -f "$CNF"' EXIT INT TERM

cat > "$CNF" <<EOF
[client]
host=$DB_HOST
port=$DB_PORT
user=$DB_USER
password=$DB_PASSWORD
EOF

DB_FILE="$BACKUP_DIR/db_${DB_NAME}_${STAMP}.sql.gz"
echo "[1/3] Veritabani dokumu: $DB_FILE"
mysqldump --defaults-extra-file="$CNF" \
  --single-transaction --quick --routines --events \
  --default-character-set=utf8mb4 \
  "$DB_NAME" | gzip -9 > "$DB_FILE"

# --- 2) Yüklenen belgeler ----------------------------------------------------
UPLOADS_FILE="$BACKUP_DIR/uploads_${STAMP}.tar.gz"
if [ -d "$APP_DIR/uploads" ]; then
  echo "[2/3] Belgeler arsivleniyor: $UPLOADS_FILE"
  tar -czf "$UPLOADS_FILE" -C "$APP_DIR" uploads
else
  echo "[2/3] uploads/ klasoru yok, atlandi."
fi

# --- 3) Eski yedekleri temizle ----------------------------------------------
echo "[3/3] $KEEP_DAYS gunden eski yedekler siliniyor"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'db_*.sql.gz'    -mtime "+$KEEP_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'uploads_*.tar.gz' -mtime "+$KEEP_DAYS" -delete

echo "Tamam: $(date '+%Y-%m-%d %H:%M:%S')"
ls -lh "$BACKUP_DIR" | tail -5
