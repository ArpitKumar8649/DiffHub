# GitHub Secrets Configuration

Required for the CI/CD pipeline in `.github/workflows/deploy.yml`.

## Required Secrets

### GCP_PROJECT_ID

Your Google Cloud project ID.

- Found in: GCP Console → Project selector → Project ID
- Example: `diffhub-prod-123456`

### WIF_PROVIDER

Workload Identity Federation provider for keyless authentication.

- Created with:

```bash
gcloud iam workload-identity-pools create "github-pool" \
  --location="global" \
  --display-name="GitHub Actions Pool" \
  --project "$GCP_PROJECT_ID"

gcloud iam workload-identity-pools providers create-oidc "github-provider" \
  --location="global" \
  --workload-identity-pool="github-pool" \
  --display-name="GitHub Provider" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --project "$GCP_PROJECT_ID"
```

- Format: `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github-pool/providers/github-provider`

### WIF_SERVICE_ACCOUNT

Service account email for Cloud Run deployments.

- Format: `diffhub-cloudrun@YOUR-PROJECT-ID.iam.gserviceaccount.com`

### FIREBASE_SERVICE_ACCOUNT

Firebase service account JSON for Firebase Hosting deployments.

- Found in: Firebase Console → Project Settings → Service accounts → Generate new private key
- Paste the entire JSON content as the secret value

### FIREBASE_PROJECT_ID

Your Firebase project ID (same as or linked to your GCP project).

- Found in: Firebase Console → Project settings → Project ID

### VITE_API_URL

Your Cloud Run service URL with `/api` suffix.

- Format: `https://diffhub-server-HASH-uc.a.run.app/api`
- Found in: Cloud Run console after first deployment

## Setting Secrets in GitHub

1. Go to your repository → Settings → Secrets and variables → Actions
2. Click "New repository secret" for each secret above
3. Name must match exactly (case-sensitive)
