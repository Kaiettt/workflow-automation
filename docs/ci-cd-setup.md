# CI/CD Setup

## GitHub repository

1. In **Settings → Environments**, create an environment named `production`.
2. Add these **Environment secrets** to `production`:
   - `RENDER_API_KEY`: Render account API key.
   - `RENDER_SERVICE_ID`: Render backend service ID (`srv-...`).
   - `VERCEL_TOKEN`: Vercel access token.
   - `VERCEL_ORG_ID`: Vercel organization/team ID.
   - `VERCEL_PROJECT_ID`: Vercel frontend project ID.
3. Add these **Environment variables** to `production`:
   - `PROD_API_URL`: public backend origin, without a trailing slash (for example `https://api.example.com`).
4. Add the repository variable `CD_ENABLED` and set it to `false` until all provider settings below are complete. Set it to `true` to enable production deployments. CD runs only after a successful CI push to `master`, deploys Render, smoke-tests `/api/health`, then deploys the same SHA to Vercel.
5. In **Settings → Branches / Rulesets**, protect `master` and require the stable `CI OK` check. Add CodeQL as a required check only after its first successful analysis. GitHub branch protection is configured in repository settings, not by this repository workflow.
6. For production safety, add required reviewers to the `production` environment if deployment approval is wanted.

## Render

1. Configure the service to build from `monolith-backend/Dockerfile` and confirm it uses the intended production database and Redis.
2. Set Render **Auto-Deploy** to **Off** only after the GitHub CD workflow is configured and `CD_ENABLED=true`.
3. Set Render health check path to `/api/health` if the service health-check setting is available.
4. Verify the Render API reports terminal deploy statuses compatible with the workflow (`live`, `build_failed`, `update_failed`, `pre_deploy_failed`, `canceled`, or `deactivated`).
5. Check migration strategy before scaling beyond one instance; the current entrypoint runs `prisma migrate deploy` at container startup.

## Vercel

1. Link the frontend Vercel project to this repository and set its Root Directory to `frontend`.
2. Add production environment variable `VITE_API_URL` with the public backend origin, then redeploy after configuring it. Vite embeds this value at build time.
3. Disable Vercel Git auto-deploy only after the GitHub CD workflow has been configured and verified. The repository `frontend/vercel.json` supplies the SPA fallback rewrite.
4. Confirm a deployment through the CLI uses the expected production domain and frontend project.

## Rollback

Verify rollback for the Render service and Vercel project in their dashboards before relying on this workflow for production. The workflow reports deploy and smoke-test failures; rollback remains a provider dashboard operation.
