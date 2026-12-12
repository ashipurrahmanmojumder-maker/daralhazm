# Builder Stage
FROM node:24.24.0-alpine3.25 AS builder
WORKDIR /builder

# Install pnpm
RUN npm install -g pnpm

# Copy package files & install deps
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

# Copy all source code
COPY . .

# Prisma generation/build requires a URL but does not connect to this placeholder.
ENV DATABASE_URL=postgresql://localhost:5432/dar_al_hazm_build

# Build
ENV NODE_ENV=production
RUN pnpm build

# Runner Stage
FROM node:24.24.0-alpine3.25 AS runner
WORKDIR /app
ENV NODE_ENV=production

# Copy built files & node_modules
COPY --from=builder /builder/.next ./.next
COPY --from=builder /builder/node_modules ./node_modules
COPY --from=builder /builder/public ./public
COPY --from=builder /builder/package.json ./package.json

EXPOSE 3000
CMD ["pnpm", "start"]
