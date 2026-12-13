#!/usr/bin/env bash
# ============================================================
# APLIKASIKU.ND — backup-supabase.sh (standar BCP-001)
# ------------------------------------------------------------
# Mengekspor tabel Supabase ke CSV via REST API (PostgREST).
# TIDAK memerlukan psql atau alat khusus — cukup curl (ada di
# Linux/macOS; di Windows gunakan Git Bash / WSL).
#
# Pemakaian:
#   SUPABASE_URL="https://xxxx.supabase.co" \
#   SUPABASE_SERVICE_ROLE="<service_role key>" \
#   bash tools/backup-supabase.sh
#
# Tambahan tabel (mis. tabel settings/artikel lain):
#   ... TABLES="app_demos inquiries posts categories site_settings" \
#     bash tools/backup-supabase.sh
#
# HASIL: backups/<tanggal-UTC>/<tabel>.csv
# AMAN: kunci service_role hanya dibaca dari variabel lingkungan,
#       tidak pernah ditulis ke berkas atau masuk kode sumber.
# ============================================================
set -euo pipefail

TABLES="${TABLES:-app_demos inquiries posts}"

if [ -z "${SUPABASE_URL:-}" ] || [ -z "${SUPABASE_SERVICE_ROLE:-}" ]; then
  echo "GAGAL: SUPABASE_URL dan SUPABASE_SERVICE_ROLE wajib diisi." >&2
  echo "Ambil keduanya dari dashboard Supabase > Settings > API." >&2
  exit 1
fi

STAMP="$(date -u +%Y-%m-%d_%H%M)"
DEST="backups/${STAMP}"
mkdir -p "$DEST"

echo "Ekspor dimulai $(date -u '+%Y-%m-%d %H:%M UTC') -> ${DEST}/"
EXIT_CODE=0

for T in $TABLES; do
  FILE="${DEST}/${T}.csv"
  HTTP=$(curl -sS -o "$FILE.tmp" -w "%{http_code}" \
    -H "apikey: ${SUPABASE_SERVICE_ROLE}" \
    -H "Authorization: Bearer ${SUPABASE_SERVICE_ROLE}" \
    -H "Accept: text/csv" \
    "${SUPABASE_URL}/rest/v1/${T}?select=*&order=created_at.asc" || echo "000")
  if [ "$HTTP" = "200" ]; then
    mv "$FILE.tmp" "$FILE"
    ROWS=$(( $(wc -l < "$FILE") - 1 ))
    [ "$ROWS" -lt 0 ] && ROWS=0
    echo "OK    ${T}: ${ROWS} baris -> ${FILE}"
  else
    echo "GAGAL ${T}: HTTP ${HTTP} (lihat ${FILE}.tmp)" >&2
    EXIT_CODE=1
  fi
done

# Ringkasan + pengingat Storage (berkas gambar/demo tidak ikut CSV)
SIZE=$(du -sh "$DEST" | cut -f1)
echo "Selesai. Ukuran: ${SIZE}."
echo "INGAT: berkas Storage (thumbnail/screenshot/demo) diekspor terpisah"
echo "       dari dashboard Supabase > Storage, atau secukupnya salin"
echo "       folder assets/img lokal yang menjadi sumber awal."

exit $EXIT_CODE
