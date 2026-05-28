#!/bin/bash
# DiffHub — Frontend Deployment Script
# Builds React app with production API URL, deploys to Firebase Hosting

set -euo pipefail

VITE_API_URL="${VITE_API_URL:?Set VITE_API_URL to your Cloud Run service URL + /api}"

echo "Deploying DiffHub frontend..."
echo "API URL: $VITE_API_URL"

# ── Build frontend with production environment ────────────────────────────────
echo "Building frontend..."
VITE_API_URL="$VITE_API_URL" npm run build

echo "Build complete. Output size:"
du -sh dist/client/

# ── Deploy to Firebase Hosting ────────────────────────────────────────────────
echo "Deploying to Firebase Hosting..."
npx firebase deploy --only hosting

HOSTING_URL=$(npx firebase hosting:channel:list --json 2>/dev/null | \
  python3 -c "import sys,json; data=json.load(sys.stdin); print(data.get('result', {}).get('channels', [{}])[0].get('url', 'Check Firebase console'))" 2>/dev/null || \
  echo "Deployment complete — check Firebase console for URL")

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "  Frontend deployed successfully!"
echo ""
echo "  Your DiffHub instance is live."
echo "  Check the Firebase console for the hosting URL."
echo "═══════════════════════════════════════════════════════════════"
