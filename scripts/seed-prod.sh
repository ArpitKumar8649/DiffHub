#!/bin/bash
# Seeds the production database with demo data
# Run this once after first deployment

set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:?Set GCP_PROJECT_ID}"

echo "Seeding production database..."
echo "Fetching DATABASE_URL from Secret Manager..."

export DATABASE_URL=$(gcloud secrets versions access latest \
  --secret diffhub-database-url \
  --project "$PROJECT_ID")

echo "Running seed script..."
cd server
npx ts-node src/scripts/seed.ts

echo "Production database seeded ✓"
