# syntax=docker/dockerfile:1
# Planning service image for Google Cloud Run.
# Build from the repository root:
#   docker build -f services/planner/Dockerfile -t li-planner .
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# 1) Keep only the planner and the workspace packages it depends on.
FROM base AS prune
COPY . .
RUN pnpm dlx turbo@2.11.13 prune @li/planner --docker

# 2) Install (cached on lockfile), build and extract production node_modules.
FROM base AS build
COPY --from=prune /repo/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ .
RUN pnpm --filter @li/planner build \
 && pnpm --filter @li/planner deploy --prod --legacy /out

# 3) Minimal runtime: compiled bundle + production dependencies, non-root user.
FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /out/package.json ./package.json
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/services/planner/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "--enable-source-maps", "dist/main.js"]
