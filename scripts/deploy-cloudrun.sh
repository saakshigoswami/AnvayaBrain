#!/usr/bin/env bash
# Deploys Eklavya Bharat to Google Cloud Run. Run it from the repository folder inside Google Cloud Shell.
# It asks for each secret without showing it on screen; nothing is written to disk or to the repository.
set -euo pipefail

REGION="${REGION:-asia-south1}"          # Mumbai
SERVICE="${SERVICE:-eklavya-bharat}"

PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
if [ -z "$PROJECT" ]; then
  echo "No Google Cloud project selected. Run: gcloud config set project YOUR_PROJECT_ID"; exit 1
fi
echo "Project: $PROJECT   Region: $REGION   Service: $SERVICE"

ask() { local name="$1" secret="$2" val; if [ "$secret" = 1 ]; then read -r -s -p "$name: " val; echo; else read -r -p "$name: " val; fi; printf '%s' "$val"; }
SUPABASE_URL_V="$(ask 'Supabase URL (https://....supabase.co)' 0)"
SUPABASE_ANON_V="$(ask 'Supabase anon / publishable key' 1)"
GEMINI_V="$(ask 'Gemini API key (Enter to skip)' 1)"
PLACES_V="$(ask 'Google Places API key (Enter to skip)' 1)"
MAPS_V="$(ask 'Google Maps browser key (Enter to skip)' 1)"
GEMMA_URL_V="$(ask 'Gemma server URL reachable from the internet (Enter to skip)' 0)"

echo "Enabling Cloud Run, Cloud Build and Artifact Registry (first time only)..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --quiet

# '^@^' makes '@' the separator, so values may contain commas.
ENV_VARS="^@^VITE_SUPABASE_URL=${SUPABASE_URL_V}@VITE_SUPABASE_ANON_KEY=${SUPABASE_ANON_V}@SUPABASE_URL=${SUPABASE_URL_V}"
[ -n "$GEMINI_V" ] && ENV_VARS="${ENV_VARS}@GEMINI_API_KEY=${GEMINI_V}"
[ -n "$PLACES_V" ] && ENV_VARS="${ENV_VARS}@GOOGLE_PLACES_API_KEY=${PLACES_V}"
[ -n "$MAPS_V" ] && ENV_VARS="${ENV_VARS}@VITE_GOOGLE_MAPS_API_KEY=${MAPS_V}"
[ -n "$GEMMA_URL_V" ] && ENV_VARS="${ENV_VARS}@GEMMA_URL=${GEMMA_URL_V}"

gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --allow-unauthenticated \
  --port 8080 \
  --memory 1Gi \
  --timeout 900 \
  --min-instances 1 \
  --max-instances 3 \
  --set-env-vars "$ENV_VARS" \
  --quiet

echo
echo "Live at: $(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
