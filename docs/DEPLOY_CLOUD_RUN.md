# Deploying Eklavya Bharat on Google Cloud Run

The site runs as one Cloud Run service (region `asia-south1`, Mumbai): a small Node server
(`server/cloudrun.mjs`) serves the built app and the same `/api/*` routes used on Vercel.
Keys are entered at deploy time as Cloud Run environment variables; none are in the image or the repository.

## Steps (Google Cloud Shell, in the browser)
1. Open https://console.cloud.google.com, pick the project with the free-trial credits, and click the
   Cloud Shell icon (top right).
2. Get the code: either upload the source zip (Cloud Shell menu > Upload) and `unzip` it, or clone the
   private repository with a GitHub token.
3. In the code folder:
   ```bash
   gcloud config set project YOUR_PROJECT_ID
   bash scripts/deploy-cloudrun.sh
   ```
   It asks for the Supabase URL and anon key (required) and the Gemini, Places and Maps keys (optional);
   typed secrets are not shown. Copy the values from Vercel > Project > Settings > Environment Variables.
4. The first build takes about 4 to 6 minutes. The script prints the live URL at the end.

## Notes
- `--min-instances 1` keeps one copy warm so the first page loads quickly during a demo (small cost;
  set it to 0 afterwards).
- Gemma runs on the clinic laptop. A Cloud Run service cannot reach `127.0.0.1` on that laptop, so on the
  hosted site the Gemma reader shows "not reachable" unless `GEMMA_URL` points to an internet-reachable
  Gemma server. For the demo, run Gemma reads from the laptop (`npm run dev`).
- To update after new commits, run the script again from the updated code.
