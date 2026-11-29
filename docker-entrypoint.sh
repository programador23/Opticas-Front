#!/bin/sh
set -e

# Si API_URL esta definida, nginx reenvia /api/* hacia el backend.
# Asi el navegador habla con el mismo origen y no hay problemas de CORS.
# API_URL debe ser solo el origen (ej: https://opticas-back-xxxx.run.app),
# porque las rutas del backend ya incluyen el prefijo /api.
#
# proxy_pass usa una variable para que nginx resuelva el host en cada
# peticion: si el DNS falla, el contenedor igual arranca y responde 502 en
# /api, en vez de morir al iniciar (que es lo que rompe el health check).
if [ -n "$API_URL" ]; then
  # Resolver del entorno: 169.254.169.254 en Cloud Run, 127.0.0.11 en Docker.
  RESOLVER="${DNS_RESOLVER:-$(awk '/^nameserver/ { print $2; exit }' /etc/resolv.conf)}"
  RESOLVER="${RESOLVER:-169.254.169.254}"

  cat > /etc/nginx/proxy.inc <<EOF
location /api/ {
    resolver ${RESOLVER} valid=30s ipv6=off;
    set \$api_upstream "${API_URL}";
    proxy_pass \$api_upstream\$request_uri;
    proxy_http_version 1.1;
    proxy_set_header Host \$proxy_host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_read_timeout 60s;
}
EOF
else
  : > /etc/nginx/proxy.inc
fi

exec /docker-entrypoint.sh nginx -g 'daemon off;'