# ---------- Build ----------
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# URL de la API. Si se omite, el front llama a /api en el mismo origen.
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ---------- Runtime ----------
FROM nginx:1.27-alpine

RUN rm -f /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.sh /docker-entrypoint-opticas.sh
RUN chmod +x /docker-entrypoint-opticas.sh

# Cloud Run inyecta PORT; el default sirve para ejecutar la imagen localmente.
ENV PORT=8080
# Sustituir solo ${PORT} en la plantilla y dejar intactas las variables de nginx.
ENV NGINX_ENVSUBST_FILTER=^PORT$

EXPOSE 8080

ENTRYPOINT ["/docker-entrypoint-opticas.sh"]
