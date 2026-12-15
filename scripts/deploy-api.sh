#!/usr/bin/env bash
# Builds and deploys the API to Cloud Run in the wfm-smartclean project.
# Always runs under the dedicated "wfm" gcloud configuration, never the machine default.
# Usage: API_KEY=<app key> ADMIN_API_KEY=<admin key> scripts/deploy-api.sh
set -euo pipefail

export CLOUDSDK_ACTIVE_CONFIG_NAME=wfm
PROJECT=wfm-smartclean
REGION=us-central1
SERVICE=wfm-api
: "${API_KEY:?Set API_KEY to the shared key the mobile app sends}"
: "${ADMIN_API_KEY:?Set ADMIN_API_KEY to the key that guards the /v1/admin routes}"

if [[ "$(gcloud config get-value project 2>/dev/null)" != "$PROJECT" ]]; then
  echo "The wfm gcloud configuration does not point at $PROJECT; refusing to deploy." >&2
  exit 1
fi

cd "$(dirname "$0")/.."
# CPU stays allocated after a response so a recording can be processed in the background.
gcloud run deploy "$SERVICE" \
  --source . \
  --project "$PROJECT" \
  --region "$REGION" \
  --service-account "wfm-api@$PROJECT.iam.gserviceaccount.com" \
  --allow-unauthenticated \
  --no-cpu-throttling \
  --memory 512Mi \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars "BACKEND=gcp,GOOGLE_CLOUD_PROJECT=$PROJECT,MEDIA_BUCKET=wfm-smartclean-walkthroughs,API_KEY=$API_KEY,ADMIN_API_KEY=$ADMIN_API_KEY"
