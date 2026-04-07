# meetflow API service — development image
# Wave 1: skeleton only. apps/api is created in Wave 2.
FROM node:20-alpine

WORKDIR /workspace

# Enable pnpm via corepack (pinned to match root package.json packageManager)
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

ENV PNPM_HOME=/root/.pnpm-store
ENV PATH=$PNPM_HOME:$PATH

# Copy workspace manifests first for better layer caching.
# Wave 2 builders should add additional package.json copies as new packages are introduced.
COPY package.json pnpm-workspace.yaml ./
COPY pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared-types/package.json ./packages/shared-types/

# Use frozen install in CI; fall back to a regular install during early dev when the lockfile may be missing.
RUN pnpm install --frozen-lockfile || pnpm install

EXPOSE 4030

CMD ["pnpm", "--filter", "@meetflow/api", "dev"]
