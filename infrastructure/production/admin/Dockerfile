FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

FROM base AS dependencies
WORKDIR /workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/admin/package.json apps/admin/package.json
COPY packages/content-models/package.json packages/content-models/package.json
RUN --mount=type=cache,id=pnpm-admin,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @learnbox/admin...

FROM dependencies AS builder
ARG NEXT_PUBLIC_LEARNBOX_SUBSCRIPTION_ADMIN_UI_ENABLED=false
ENV NEXT_PUBLIC_LEARNBOX_SUBSCRIPTION_ADMIN_UI_ENABLED=$NEXT_PUBLIC_LEARNBOX_SUBSCRIPTION_ADMIN_UI_ENABLED
ARG NEXT_PUBLIC_LEARNBOX_ADMIN_PASSKEY_UI_ENABLED=false
ENV NEXT_PUBLIC_LEARNBOX_ADMIN_PASSKEY_UI_ENABLED=$NEXT_PUBLIC_LEARNBOX_ADMIN_PASSKEY_UI_ENABLED
ARG NEXT_PUBLIC_LEARNBOX_ADMIN_OTP_UI_ENABLED=false
ENV NEXT_PUBLIC_LEARNBOX_ADMIN_OTP_UI_ENABLED=$NEXT_PUBLIC_LEARNBOX_ADMIN_OTP_UI_ENABLED
ARG NEXT_PUBLIC_LEARNBOX_ADMIN_SUPPORT_TICKETS_ENABLED=false
ENV NEXT_PUBLIC_LEARNBOX_ADMIN_SUPPORT_TICKETS_ENABLED=$NEXT_PUBLIC_LEARNBOX_ADMIN_SUPPORT_TICKETS_ENABLED
COPY apps/admin apps/admin
COPY packages/content-models packages/content-models
COPY content content
RUN pnpm --filter @learnbox/admin build

FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
WORKDIR /app
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/admin/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/admin/public ./apps/admin/public
# Provenance. The image is built with --build-arg APP_SOURCE_SHA=<full sha> and records it both as
# the standard OCI label (readable from the image without starting it) and as a runtime env var
# (readable from the running container), so the commit a deployment serves can be established from
# either side. The variable deliberately carries the same name as the learner's
# (infrastructure/production/app/Dockerfile), so one readback works across both services and
# tools/cp8/cp9-replacement-artifact-proof.sh verifies an Admin candidate unchanged. A build that
# forgets the argument is visible as the literal "unknown" rather than as a missing variable.
ARG APP_SOURCE_SHA=unknown
LABEL org.opencontainers.image.revision="${APP_SOURCE_SHA}"
LABEL org.opencontainers.image.title="learnbox-admin"
ENV APP_SOURCE_SHA=${APP_SOURCE_SHA}
USER nextjs
EXPOSE 3000
CMD ["node", "apps/admin/server.js"]
