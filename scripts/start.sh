#!/bin/sh
# Production start for hosts with a persistent volume (e.g. Railway).
# Seeds demo data on the very first boot only — never on restart/redeploy,
# so real data entered after that first boot is never wiped.
set -e

DB_DIR="${DATA_DIR:-$(pwd)/data}"
DB_FILE="$DB_DIR/exam.db"

if [ ! -f "$DB_FILE" ]; then
  echo "No database found at $DB_FILE — seeding demo data..."
  npm run db:seed
else
  echo "Existing database found at $DB_FILE — skipping seed."
fi

exec npm run start
