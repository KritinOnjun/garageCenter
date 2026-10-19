#!/usr/bin/env bash
# Search benchmark against the LOCAL Supabase database (supabase/perf/).
#   cleanup → load 50k jobs → checkpoint → measure search_all → cleanup
set -euo pipefail
cd "$(dirname "$0")/../supabase/perf"
container="supabase_db_$(sed -n 's/^project_id = "\(.*\)"/\1/p' ../config.toml)"
psql_as() {
  docker exec -i "$container" psql -U "$1" -d postgres -X -q -v ON_ERROR_STOP=1 2>&1 \
    | { grep -v '^WARNING:  permission denied to' || true; }
  return "${PIPESTATUS[0]}"
}

psql_as postgres < search-benchmark-cleanup.sql
psql_as postgres < search-benchmark-load.sql
# Flush the bulk load to disk before measuring (only the local superuser may checkpoint).
echo "checkpoint;" | psql_as supabase_admin
psql_as postgres < search-benchmark-run.sql
psql_as postgres < search-benchmark-cleanup.sql
