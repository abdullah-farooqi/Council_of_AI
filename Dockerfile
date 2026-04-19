# Stage 1: Build & Package
# ----------------------
FROM node:20-slim AS builder

# Install build dependencies
WORKDIR /build
COPY package*.json ./
RUN npm ci

# Copy source and build production artifact
COPY . .
RUN npm run package

# Stage 2: Verification (Optional CI test runner)
# ----------------------
FROM node:20-slim AS release

WORKDIR /dist

# Non-root user for security (OWASP Least Privilege)
RUN groupadd --system appgroup && useradd --system --gid appgroup appuser
USER appuser

# Only copy the final artifact from the builder
COPY --from=builder /build/council-of-ai.vsix ./
COPY --from=builder /build/dist ./dist

# Standard entry point to verify build exists
CMD ["ls", "-la", "council-of-ai.vsix"]
