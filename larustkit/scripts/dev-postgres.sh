#!/usr/bin/env bash
# Disposable PostgreSQL for the tests and the example host. Prints the variables to export:
#
#   source <(scripts/dev-postgres.sh)
#
# Safe to run again: it reuses its container and keeps the data. The passwords are for local
# development only. Remove everything with `podman rm --force jsonforms-builder-dev-postgres`.
#
# JSONFORMS_PG_CONTAINER, JSONFORMS_PG_PORT: other container name, other port of 127.0.0.1.
set -euo pipefail

container="${JSONFORMS_PG_CONTAINER:-jsonforms-builder-dev-postgres}"
port="${JSONFORMS_PG_PORT:-55470}"
image="docker.io/library/postgres:18.1-alpine"

# Owner of the databases: runs the migrations. Runtime: Larustkit's default role name.
owner="jsonforms_owner"
runtime="larustkit_app"
password="local-dev-only"
databases=(jsonforms_global_test jsonforms_tenant_test jsonforms_host_dev)

if ! podman container exists "$container"; then
    echo "Creating $container on 127.0.0.1:$port" >&2
    if ! podman run --detach --pull=never --name "$container" \
        --publish "127.0.0.1:$port:5432" --env "POSTGRES_PASSWORD=$password" "$image" >/dev/null; then
        # A container that could not bind its port would be reused, with that port, next time.
        podman rm --force --ignore "$container" >/dev/null
        echo "Cannot start $container: is port $port free? Set JSONFORMS_PG_PORT" >&2
        exit 1
    fi
else
    podman start "$container" >/dev/null
    # The port of an existing container cannot change.
    port="$(podman inspect --format \
        '{{(index (index .HostConfig.PortBindings "5432/tcp") 0).HostPort}}' "$container")"
fi

# Over TCP: during its first start, the image runs a temporary server on the Unix socket only.
ready() { podman exec "$container" pg_isready --quiet --host 127.0.0.1 --username postgres; }
for _ in {1..60}; do
    ready && break
    sleep 0.5
done
ready || { echo "$container does not answer: see 'podman logs $container'" >&2; exit 1; }

sql() {
    podman exec --interactive "$container" \
        psql --username postgres --dbname "$1" --quiet --tuples-only --no-align \
        --set ON_ERROR_STOP=1
}

for role in "$owner" "$runtime"; do
    if [[ -z "$(sql postgres <<<"SELECT 1 FROM pg_roles WHERE rolname = '$role'")" ]]; then
        sql postgres <<<"CREATE ROLE $role"
    fi
    sql postgres <<<"ALTER ROLE $role LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD '$password'"
done

for database in "${databases[@]}"; do
    if [[ -z "$(sql postgres <<<"SELECT 1 FROM pg_database WHERE datname = '$database'")" ]]; then
        sql postgres <<<"CREATE DATABASE $database OWNER $owner"
    fi
    sql "$database" <<SQL
REVOKE ALL ON DATABASE $database FROM PUBLIC;
GRANT CONNECT ON DATABASE $database TO $runtime;
ALTER SCHEMA public OWNER TO $owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO $runtime;
SQL
done

url() { echo "postgres://$1:$password@127.0.0.1:$port/$2"; }
cat <<EXPORTS
export JSONFORMS_GLOBAL_OWNER_URL=$(url "$owner" jsonforms_global_test)
export JSONFORMS_GLOBAL_APP_URL=$(url "$runtime" jsonforms_global_test)
export JSONFORMS_TENANT_OWNER_URL=$(url "$owner" jsonforms_tenant_test)
export JSONFORMS_TENANT_APP_URL=$(url "$runtime" jsonforms_tenant_test)
export JSONFORMS_HOST_OWNER_URL=$(url "$owner" jsonforms_host_dev)
export JSONFORMS_HOST_APP_URL=$(url "$runtime" jsonforms_host_dev)
EXPORTS
