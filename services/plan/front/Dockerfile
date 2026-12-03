# Builds beacon-plan-front: nginx serving the Angular SPA bundle and proxying /api to plan-server.
# Build context is the repo root: the server-build stage only produces server/dist/swagger.json,
# which the front's `npm run generate` reads to produce the typed API client.

ARG NGINX_BASE_IMAGE=registry.access.redhat.com/ubi9/nginx-126

# ---- Build server (only enough to produce swagger.json) ----
FROM registry.access.redhat.com/ubi9/nodejs-24 AS server-build
USER root

WORKDIR /app/services/plan/server

COPY services/plan/server/package*.json ./
RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

COPY services/plan/server/ ./
# generate only (TSOA spec + routes): tsc output is never consumed here.
RUN npm run generate

# ---- Build front ----
FROM registry.access.redhat.com/ubi9/nodejs-24 AS front-build
USER root

# openapi-generator-cli (npm run generate) runs a Java jar.
RUN dnf install -y java-21-openjdk-headless && dnf clean all && rm -rf /var/cache/dnf

COPY --from=server-build /app/services/plan/server/dist /app/services/plan/server/dist

WORKDIR /app/services/plan/front

COPY services/plan/front/package*.json ./
RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

COPY services/plan/front/ ./
# The Angular output folder is named after the project; copy whichever one built.
RUN npm run build \
  && mkdir -p /app/spa \
  && cp -R dist/*/browser/. /app/spa/

# ---- Runtime: nginx with the SPA baked in ----
# UBI9 nginx-126: non-root (UID 1001), listens on 8080. Its default server block includes
# /opt/app-root/etc/nginx.default.d/*.conf, which is where the template below is rendered.
FROM ${NGINX_BASE_IMAGE}

ARG IMAGE_VERSION="0.0.0-default"
USER root
RUN dnf update -y --setopt=tsflags=nodocs \
  && dnf -y clean all \
  && rm -rf /var/cache/dnf \
  && chown -R 1001:0 /var/log/nginx /var/lib/nginx \
  && chmod -R ug+rwX /var/log/nginx /var/lib/nginx
USER 1001

ENV NGINX_BACKEND_URL=http://plan-server:3100 \
    NGINX_RESOLVER=127.0.0.11 \
    NGINX_CLIENT_MAX_BODY_SIZE=11m

COPY services/plan/front/nginx.conf.template /etc/nginx/templates/beacon-plan.conf.template
COPY --from=front-build /app/spa /opt/app-root/src

# Single-quote the var list so envsubst leaves nginx variables ($host, $uri) alone. The S2I
# run script adds an /etc/passwd entry for an injected UID and then starts nginx.
CMD ["/bin/sh", "-c", "envsubst '${NGINX_BACKEND_URL} ${NGINX_CLIENT_MAX_BODY_SIZE} ${NGINX_RESOLVER}' < /etc/nginx/templates/beacon-plan.conf.template > /opt/app-root/etc/nginx.default.d/beacon-plan.conf && exec /usr/libexec/s2i/run"]
