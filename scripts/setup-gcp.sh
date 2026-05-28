#!/bin/bash
# DiffHub — GCP Initial Setup Script
# Run this once to configure your GCP project
# Prerequisites: gcloud CLI installed and authenticated

set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
PROJECT_ID="${GCP_PROJECT_ID:?Set GCP_PROJECT_ID environment variable}"
REGION="us-central1"
SERVICE_ACCOUNT="diffhub-cloudrun"
REPO_NAME="diffhub"

echo "Setting up DiffHub on GCP project: $PROJECT_ID"

# ── Enable required APIs ──────────────────────────────────────────────────────
echo "Enabling GCP APIs..."
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudbuild.googleapis.com \
  --project "$PROJECT_ID"

echo "APIs enabled ✓"

# ── Create Artifact Registry repository ───────────────────────────────────────
echo "Creating Artifact Registry repository..."
gcloud artifacts repositories create "$REPO_NAME" \
  --repository-format docker \
  --location "$REGION" \
  --description "DiffHub Docker images" \
  --project "$PROJECT_ID" || echo "Repository already exists"

echo "Artifact Registry repository created ✓"

# ── Create service account for Cloud Run ─────────────────────────────────────
echo "Creating service account..."
gcloud iam service-accounts create "$SERVICE_ACCOUNT" \
  --display-name "DiffHub Cloud Run Service Account" \
  --project "$PROJECT_ID" || echo "Service account already exists"

# Grant Secret Manager access
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:${SERVICE_ACCOUNT}@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role "roles/secretmanager.secretAccessor"

echo "Service account configured ✓"

# ── Create secrets in Secret Manager ─────────────────────────────────────────
echo ""
echo "Creating secrets in Secret Manager..."
echo "You will be prompted to enter values for each secret."
echo ""

# Database URL from Aiven
echo -n "Enter your Aiven DATABASE_URL (postgresql://...): "
read -rs DATABASE_URL
echo ""
echo -n "$DATABASE_URL" | gcloud secrets create diffhub-database-url \
  --data-file=- \
  --project "$PROJECT_ID" || \
  echo -n "$DATABASE_URL" | gcloud secrets versions add diffhub-database-url \
  --data-file=- \
  --project "$PROJECT_ID"

# CORS origin (your Firebase Hosting URL)
echo -n "Enter your Firebase Hosting URL (https://YOUR-PROJECT.web.app): "
read -r CORS_ORIGIN
echo -n "$CORS_ORIGIN" | gcloud secrets create diffhub-cors-origin \
  --data-file=- \
  --project "$PROJECT_ID" || \
  echo -n "$CORS_ORIGIN" | gcloud secrets versions add diffhub-cors-origin \
  --data-file=- \
  --project "$PROJECT_ID"

echo "Secrets created ✓"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  GCP setup complete!"
echo ""
echo "  Next steps:"
echo "  1. Run ./scripts/deploy-backend.sh to deploy the server"
echo "  2. Run ./scripts/deploy-frontend.sh to deploy the frontend"
echo "═══════════════════════════════════════════════════════════════"
