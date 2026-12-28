FROM node:24.14.1-slim AS base

ARG APP_DOMAIN="sandbox.exactly.app"
ARG CHAIN_ID="11155420"

FROM base AS build
SHELL ["/bin/bash", "-o", "pipefail", "-c"]
# hadolint ignore=DL3008
RUN apt-get update && apt-get install -y ca-certificates curl git rsync unzip --no-install-recommends && \
  rm -rf /var/lib/apt/lists/* && \
  corepack enable
# cspell:ignore dpkg esac
ARG FOUNDRY_VERSION="v1.11.0"
RUN arch="$(dpkg --print-architecture)" && \
  case "$arch" in \
    amd64) checksum="efd0d8fedb6d8d07c33a66ce3743fe146b63d5f7f673f3e5b77538a0e9088b99" ;; \
    arm64) checksum="cd35b56bfe3522b5cf2c60315ae687ae25a271abe0dcfbecd19712a3eb606c9c" ;; \
    *) exit 1 ;; \
  esac && \
  curl -fsSLo /tmp/foundry.tar.gz "https://github.com/foundry-rs/foundry/releases/download/$FOUNDRY_VERSION/foundry_${FOUNDRY_VERSION}_linux_$arch.tar.gz" && \
  echo "$checksum  /tmp/foundry.tar.gz" | sha256sum -c - && \
  tar -xzf /tmp/foundry.tar.gz -C /usr/local/bin forge cast anvil && \
  rm /tmp/foundry.tar.gz
WORKDIR /usr/src/app
COPY . .
ENV NX_DAEMON=false
ENV REDISMS_DISABLE_POSTINSTALL=true
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile
RUN --mount=type=cache,id=nx,target=/usr/src/app/node_modules/.cache/nx \
  npx nx run-many -t build -p server mobile --parallel=2
RUN ! find dist -type f ! -name '*.map' -size +10000000c | grep .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
  mv dist server/app && \
  pnpm deploy --legacy --filter server --prod --ignore-scripts --prefer-offline --allow-unused-patches /prod/server

FROM base AS server
# hadolint ignore=DL3008
RUN apt-get update && apt-get install -y dumb-init --no-install-recommends && \
  rm -rf /var/lib/apt/lists/* && \
  adduser --group --system server
WORKDIR /prod/server
COPY --from=build --chown=server:server /prod/server .
USER server
EXPOSE 3000/tcp
ENTRYPOINT ["dumb-init", "node", "--require=./dist/instrument.cjs"]
CMD ["dist/index.cjs"]
