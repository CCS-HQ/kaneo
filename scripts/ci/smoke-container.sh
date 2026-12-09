#!/usr/bin/env bash
set -euo pipefail

image="${1:?Usage: smoke-container.sh IMAGE}"
suffix="${GITHUB_RUN_ID:-local}-$$"
network="kaneo-smoke-$suffix"
database="kaneo-smoke-db-$suffix"
application="kaneo-smoke-app-$suffix"

# Called indirectly by the EXIT trap on both success and failure.
# shellcheck disable=SC2329
cleanup() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ]; then
    docker logs --tail=100 "$database" 2>&1 || true
    docker logs --tail=100 "$application" 2>&1 || true
  fi
  docker rm -fv "$application" "$database" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  exit "$status"
}
trap 'cleanup' EXIT

POSTGRES_PASSWORD="$(openssl rand -hex 32)"
AUTH_SECRET="$(openssl rand -hex 32)"
export POSTGRES_PASSWORD AUTH_SECRET
export POSTGRES_USER=kaneo POSTGRES_DB=kaneo POSTGRES_HOST=postgres
export KANEO_CLIENT_URL=http://localhost:5173

docker network create "$network" >/dev/null
docker run -d --name "$database" --network "$network" \
  --network-alias postgres \
  -e POSTGRES_USER -e POSTGRES_DB -e POSTGRES_PASSWORD \
  postgres:16-alpine >/dev/null

database_ready=false
database_deadline=$((SECONDS + 120))
while ((SECONDS < database_deadline)); do
  if docker exec "$database" pg_isready -h 127.0.0.1 -t 2 -U kaneo -d kaneo >/dev/null 2>&1; then
    database_ready=true
    break
  fi
  sleep 2
done
if [ "$database_ready" != true ]; then
  echo 'PostgreSQL did not become ready within 120 seconds.' >&2
  exit 1
fi

docker run -d --name "$application" --network "$network" \
  -e POSTGRES_USER -e POSTGRES_DB -e POSTGRES_HOST -e POSTGRES_PASSWORD \
  -e AUTH_SECRET -e KANEO_CLIENT_URL \
  "$image" >/dev/null

application_deadline=$((SECONDS + 180))
while ((SECONDS < application_deadline)); do
  if docker exec "$application" wget -Y off -T 5 -qO- \
    http://127.0.0.1:5173/api/health 2>/dev/null | grep -q '"status":"ok"'; then
    docker exec "$application" wget -Y off -T 5 -q --spider \
      http://127.0.0.1:5173/
    echo 'Application health endpoint and web root passed.'
    exit 0
  fi
  sleep 2
done
echo 'Kaneo did not become ready within 180 seconds.' >&2
exit 1
