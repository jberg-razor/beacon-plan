# Builds beacon-plan-server: the TSOA API that reads and writes GitHub through the gh CLI.
# Build context is the repo root (see infra/docker-compose.yml and `task server:docker:build`).

# ---- Build server ----
FROM registry.access.redhat.com/ubi9/nodejs-24 AS server-build
USER root

WORKDIR /app/services/plan/server

COPY services/plan/server/package*.json ./
RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

# `npm run build` runs generate (TSOA spec + routes, no openapi-generator) and then tsc.
COPY services/plan/server/ ./
RUN npm run build

# Drop dev deps so the runtime stage can COPY the pruned tree forward.
RUN npm prune --omit=dev

# ---- Runtime ----
FROM registry.access.redhat.com/ubi9/nodejs-24
USER root

# gh CLI from GitHub's official RPM repo: the server shells out to `gh api`.
RUN curl -fsSL https://cli.github.com/packages/rpm/gh-cli.repo -o /etc/yum.repos.d/gh-cli.repo \
  && dnf install -y --setopt=tsflags=nodocs gh \
  && gh --version \
  && dnf update -y --setopt=tsflags=nodocs \
  && dnf -y clean all \
  && rm -rf /var/cache/dnf

ARG IMAGE_VERSION="0.0.0-default"
ARG GIT_COMMIT_SHA="unknown"
ENV IMAGE_VERSION=${IMAGE_VERSION}
ENV GIT_COMMIT_SHA=${GIT_COMMIT_SHA}
ENV NODE_ENV=production
ENV BAI_PORT=3100

WORKDIR /app/services/plan/server

COPY services/plan/server/package*.json ./
COPY --from=server-build /app/services/plan/server/node_modules ./node_modules
COPY --from=server-build /app/services/plan/server/dist ./dist

# Arbitrary-UID safety: HOME at the world-writable /tmp, so gh can write its config
# and cache without an /etc/passwd entry. GH_TOKEN is read from the environment.
ENV HOME=/tmp

EXPOSE 3100
USER 1000
ENTRYPOINT ["node", "dist/src/main.js"]
