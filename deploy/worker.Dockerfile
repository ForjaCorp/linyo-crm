# Coolify only pulls the image that "Container images" published for this commit.
ARG SOURCE_COMMIT
FROM ghcr.io/forjacorp/linyo-worker:${SOURCE_COMMIT} AS worker
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4100/healthz').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"
