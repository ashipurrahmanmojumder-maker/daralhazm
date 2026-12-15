FROM node:24.24.0-alpine3.25 AS builder
WORKDIR /builder
RUN npm install -g pnpm@10.14.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_URL
ENV NEXT_PUBLIC_URL=$NEXT_PUBLIC_URL
ENV APP_DOCKER_BUILD=1 APP_DEPLOYMENT_ENV=development NODE_ENV=production
ENV DATABASE_URL=postgresql://localhost:5432/dar_al_hazm_build DATABASE_URL_UNPOOLED=postgresql://localhost:5432/dar_al_hazm_build
RUN pnpm build

FROM node:24.24.0-alpine3.25 AS runner
WORKDIR /app
ARG NEXT_PUBLIC_URL
ENV NEXT_PUBLIC_URL=$NEXT_PUBLIC_URL
ENV NODE_ENV=production
COPY --chown=node:node --from=builder /builder/.next/standalone ./
COPY --from=builder /builder/.next/static ./.next/static
COPY --from=builder /builder/public ./public
COPY --from=builder /builder/scripts/preview-ingress.mjs /builder/scripts/start-protected-preview.mjs ./scripts/
COPY --from=builder /builder/src/lib/deployment-environment.mjs ./src/lib/
USER node
EXPOSE 3000
CMD ["node", "scripts/start-protected-preview.mjs"]
