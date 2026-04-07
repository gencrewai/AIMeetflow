# meetflow Worker service — development image (BullMQ consumer)
# Wave 1: skeleton only. apps/worker is created in Wave 2.
FROM node:20-alpine

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

ENV PNPM_HOME=/root/.pnpm-store
ENV PATH=$PNPM_HOME:$PATH

COPY package.json pnpm-workspace.yaml ./
COPY pnpm-lock.yaml* ./
COPY tsconfig.base.json ./
COPY apps/worker/package.json ./apps/worker/
COPY packages/shared-types/package.json ./packages/shared-types/

RUN pnpm install --frozen-lockfile || pnpm install

# No EXPOSE — worker has no HTTP surface.

CMD ["pnpm", "--filter", "@meetflow/worker", "dev"]
