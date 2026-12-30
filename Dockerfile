# syntax=docker/dockerfile:1.7
# Multi-stage build. NEXT_PUBLIC_* values are inlined at build time, so the branch
# env file is mounted as a BuildKit secret instead of being baked into a layer.
FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

FROM deps AS builder
# BuildKit does not include secret contents in the layer cache key, so an env change
# alone would reuse the stale copy of the NEXT_PUBLIC_* values inlined by `pnpm build`.
# The CI passes the env file checksum here to force a rebuild when it changes.
ARG NEXT_PUBLIC_CACHE_BUST=0
COPY . .
RUN --mount=type=secret,id=env_file,target=/app/.env.production.local \
    echo "env checksum: $NEXT_PUBLIC_CACHE_BUST" && pnpm build
RUN test -d .next/standalone

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
