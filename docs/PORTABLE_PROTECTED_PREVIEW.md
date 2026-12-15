# Portable protected Preview

Use the published Vercel Preview as the primary path. An off-platform candidate requires separate source and service approval. No provider or database changes are part of the portability candidate.

## Runtime contract

- For Docker, set APP_DEPLOYMENT_ENV=preview explicitly. Vercel continues to select deployment mode from its managed metadata when the explicit setting is absent. A mismatch rejects the configuration. Direct local development and tests retain their Development default. A local production-mode build requires explicit build-time selection when Vercel metadata is absent.
- Supply APP_URL and NEXT_PUBLIC_URL as the same exact HTTPS origin. Pass that same public origin as the NEXT_PUBLIC_URL build argument. Set CSRF_COOKIE_SECRET to the dedicated Preview secret, and use a randomly generated 32-byte base64url PILOT_INGRESS_TOKEN at runtime. Authenticate to the gateway as preview using that token as the password. Keep the token out of logs, URL parameters, Docker build arguments and source.
- Set PREVIEW_DATABASE_URL to the approved pooled TLS Preview endpoint and PREVIEW_VALKEY_URL to the dedicated Aiven TLS service URI. Set PREVIEW_VALKEY_ENDPOINT to the verified service hostname and port, without userinfo. Leave generic PostgreSQL and Upstash bindings absent in Docker. Leave RESEND_API_KEY unset and indexing disabled.
- Expose only the gateway port. The standalone Next listener binds to 127.0.0.1:3100. Health checks use GET or HEAD /healthz and report only local listener status. Run the platform's public HTTPS check before connecting private services. If the approved Stripe sandbox key and signing secret are configured, the exact POST /api/webhook exception requires a fresh valid raw-body signature at the gateway and the application checks the signature and test event again. Keep other traffic protected.

## Bounded container smoke test

1. Export only the exact reviewed revision into a clean build context. Keep credentials outside it. On an approved Docker host run:

   ```sh
   docker build --build-arg NEXT_PUBLIC_URL=https://approved-pilot.example -t daralhazm-protected:review .
   docker run --rm --entrypoint node daralhazm-protected:review --version
   docker run --rm --name daralhazm-protected-preview --memory=512m --memory-swap=512m --env-file /private/approved-preview.env -p 127.0.0.1:3506:3000 daralhazm-protected:review
   ```

2. Verify unauthenticated denial on home, Arabic, account, admin, and GraphQL. Verify the internal Next port is unreachable externally, the gateway health endpoint leaks no service data, and the signed webhook exception rejects missing, stale and tampered signatures. With approved runtime bindings, verify read-only Preview catalog readiness and Valkey over TLS. Test normal customer sessions and CSRF behind the gateway. Leave newsletter and indexing disabled.
3. Use docker stats and the cgroup memory peak during bounded warm and cold bilingual page, auth and image requests. Record peak RSS, OOM events, restart behavior, container Node version and startup latency. Stop if the 512 MB cap cannot sustain the workload. A build or local Node run alone establishes no container memory result.
4. Test platform HTTPS access and idle Webhook timing only after a separately approved isolated deployment. Keep the current protected Vercel Preview available for rollback. No migration replay is part of this pilot.
