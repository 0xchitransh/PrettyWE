#!/bin/sh
# One-time setup of a hosted database: migrations, the catalogue, and the owner login.
#
#   cp .env.production.example .env.production   # fill it in (it is gitignored)
#   npm run db:setup
#
# Safe to re-run: migrations are idempotent, the import never overwrites stock, and
# admin:create updates the existing owner. Secrets are read from the file and never printed.
set -eu

ENV_FILE="${1:-.env.production}"
[ -f "$ENV_FILE" ] || { echo "Missing $ENV_FILE. Copy .env.production.example to $ENV_FILE and fill it in."; exit 1; }

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

# POSTGRES_URL_NON_POOLING (from the Vercel/Supabase integration) works as DATABASE_URL here.
if [ -z "${DATABASE_URL:-}" ] && [ -n "${POSTGRES_URL_NON_POOLING:-}" ]; then DATABASE_URL="$POSTGRES_URL_NON_POOLING"; fi
export DATABASE_URL="${DATABASE_URL:-}"
# Drop the integration's "supa=" marker, which Prisma does not understand.
if [ -n "$DATABASE_URL" ]; then
  DATABASE_URL=$(node -e 'try{const u=new URL(process.env.DATABASE_URL);u.searchParams.delete("supa");process.stdout.write(u.toString())}catch{process.stdout.write(process.env.DATABASE_URL)}')
  export DATABASE_URL
fi

for v in DATABASE_URL ADMIN_EMAIL ADMIN_PASSWORD; do
  eval "val=\${$v:-}"
  [ -n "$val" ] || { echo "$v is empty in $ENV_FILE."; exit 1; }
done

HOST=$(printf '%s' "$DATABASE_URL" | sed -E 's#^[a-z]+://[^@]*@([^/:?]+).*#\1#')
case "$HOST" in
  localhost|127.0.0.1|::1) [ "${ALLOW_LOCAL:-}" = "1" ] || { echo "DATABASE_URL points at $HOST. Use your hosted database, or set ALLOW_LOCAL=1."; exit 1; } ;;
esac
case "$DATABASE_URL" in
  *:6543*) echo "DATABASE_URL uses port 6543 (the pooler). Migrations need the direct/session URL on port 5432."; exit 1 ;;
esac
FEED="${CATALOG_FEED:-$HOME/Downloads/scrapper/products.json}"
IMAGES="${CATALOG_IMAGES:-$HOME/Downloads/scrapper/hairdoo_images}"
[ -f "$FEED" ] || { echo "Product feed not found: $FEED (set CATALOG_FEED)."; exit 1; }
[ -d "$IMAGES" ] || { echo "Image folder not found: $IMAGES (set CATALOG_IMAGES)."; exit 1; }

echo "Database host: $HOST"
echo "1/3 Applying migrations..."
npx prisma migrate deploy
echo "2/3 Importing the catalogue..."
npm run catalog:import -- --feed "$FEED" --images "$IMAGES"
echo "3/3 Creating the owner login ($ADMIN_EMAIL)..."
npm run admin:create
echo "Done. Next: run 'npm run preflight -- --env $ENV_FILE' for the launch checklist."
