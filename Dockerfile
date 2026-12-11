# Eklavya Bharat on Google Cloud Run. Build: gcloud run deploy (see docs/DEPLOY_CLOUD_RUN.md).
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# The lockfile is made on Windows and lacks Rollup's Linux binary (npm optional-dependency bug), so add it here.
RUN npm ci --no-audit --no-fund \
 && npm install --no-save --no-audit --no-fund "@rollup/rollup-linux-x64-gnu@$(node -p "require('rollup/package.json').version")"
COPY . .
# Browser settings are placeholders here and are filled from Cloud Run environment variables at start-up.
ENV VITE_SUPABASE_URL=__RUNTIME_VITE_SUPABASE_URL__ \
    VITE_SUPABASE_ANON_KEY=__RUNTIME_VITE_SUPABASE_ANON_KEY__ \
    VITE_GOOGLE_MAPS_API_KEY=__RUNTIME_VITE_GOOGLE_MAPS_API_KEY__
RUN npx vite build && node scripts/build-server.mjs && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/server ./server
COPY package.json ./
USER node
EXPOSE 8080
CMD ["node", "server/cloudrun.mjs"]
