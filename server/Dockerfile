# ── Stage 1: Builder ──────────────────────────────────────────────────────────
# Uses the full Node.js image to compile TypeScript and generate Prisma client
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files first for better Docker layer caching
# If package.json doesn't change, npm install layer is reused
COPY package*.json ./
COPY prisma ./prisma/

# Install ALL dependencies (including devDependencies for TypeScript)
RUN npm ci

# Generate Prisma client from schema
# Must happen before TypeScript compilation since generated types are imported
RUN npx prisma generate

# Copy source and compile TypeScript to JavaScript
COPY tsconfig.json ./
COPY src ./src/
RUN npm run build

# ── Stage 2: Production ───────────────────────────────────────────────────────
# Minimal image with only what's needed to run the compiled server
FROM node:22-alpine AS production

WORKDIR /app

# Install dumb-init for proper signal handling in containers
# Without this, Node.js runs as PID 1 and doesn't receive SIGTERM correctly
RUN apk add --no-cache dumb-init

# Create non-root user for security
# Cloud Run best practice: never run as root
RUN addgroup -g 1001 -S nodejs && \
    adduser -S diffhub -u 1001

# Copy package files and install ONLY production dependencies
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copy Prisma schema and generated client from builder stage
COPY --chown=diffhub:nodejs --from=builder /app/prisma ./prisma/
COPY --chown=diffhub:nodejs --from=builder /app/node_modules/.prisma ./node_modules/.prisma/
COPY --chown=diffhub:nodejs --from=builder /app/node_modules/@prisma ./node_modules/@prisma/

# Copy compiled TypeScript output
COPY --chown=diffhub:nodejs --from=builder /app/dist ./dist/

# Switch to non-root user
USER diffhub

# Cloud Run sets PORT environment variable — default to 8080
# Must listen on 0.0.0.0, not 127.0.0.1, for Cloud Run to route traffic
EXPOSE 8080
ENV PORT=8080
ENV NODE_ENV=production

# Health check for local docker run testing
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:8080/api/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1) })"

# Use dumb-init to wrap node — ensures SIGTERM propagates correctly
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/index.js"]
