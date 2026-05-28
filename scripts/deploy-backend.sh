#!/bin/bash
# DiffHub — Backend Deployment Script
# Builds Docker image, pushes to Artifact Registry, deploys to Cloud Run

set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:?Set GCP_PROJECT_ID}"
REGION="us-central1"
SERVICE_NAME="diffhub-server"
IMAGE_PATH="${REGION}-docker.pkg.dev/${PROJECT_ID}/diffhub/diffhub-server"

echo "Deploying DiffHub backend..."
echo "Project: $PROJECT_ID"
echo "Region:  $REGION"

# ── Authenticate Docker with Artifact Registry ────────────────────────────────
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet

# ── Build Docker image ────────────────────────────────────────────────────────
echo "Building Docker image..."
cd server
docker build \
  --tag "${IMAGE_PATH}:latest" \
  --tag "${IMAGE_PATH}:$(git rev-parse --short HEAD)" \
  --platform linux/amd64 \
  .

# ── Push to Artifact Registry ─────────────────────────────────────────────────
echo "Pushing image to Artifact Registry..."
docker push "${IMAGE_PATH}:latest"
docker push "${IMAGE_PATH}:$(git rev-parse --short HEAD)"

# ── Run database migrations ───────────────────────────────────────────────────
# Run migrations as a Cloud Run Job before deploying new revision
# This ensures the schema is up to date before traffic hits the new code
echo "Running database migrations..."
DATABASE_URL=$(gcloud secrets versions access latest \
  --secret diffhub-database-url \
  --project "$PROJECT_ID")

cd ..
DATABASE_URL="$DATABASE_URL" npx ts-node server/src/scripts/migrate-prod.ts

# ── Deploy to Cloud Run ───────────────────────────────────────────────────────
echo "Deploying to Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --image "${IMAGE_PATH}:latest" \
  --platform managed \
  --region "$REGION" \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 3 \
  --concurrency 80 \
  --timeout 30s \
  --set-env-vars "NODE_ENV=production" \
  --set-secrets "DATABASE_URL=diffhub-database-url:latest" \
  --set-secrets "CORS_ORIGIN=diffhub-cors-origin:latest" \
  --project "$PROJECT_ID" \
  --quiet

# ── Get service URL ───────────────────────────────────────────────────────────
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
  --platform managed \
  --region "$REGION" \
  --format 'value(status.url)' \
  --project "$PROJECT_ID")

echo ""
echo "Waiting for deployment to be ready..."
sleep 8

# ── Verify health check ───────────────────────────────────────────────────────
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${SERVICE_URL}/api/health")
if [ "$HTTP_STATUS" = "200" ]; then
  echo "Health check passed ✓"
else
  echo "Health check failed with status $HTTP_STATUS"
  echo "Check Cloud Run logs: gcloud run services logs read $SERVICE_NAME --region $REGION"
  exit 1
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  Backend deployed successfully!"
echo "  URL: $SERVICE_URL"
echo ""
echo "  Update your frontend .env.production:"
echo "  VITE_API_URL=${SERVICE_URL}/api"
echo "═══════════════════════════════════════════════════════════════"
