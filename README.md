# Project Monitor

Project Monitor is Julius' personal development command centre. It brings GitHub repositories, recent engineering activity, project status and next-step tasks into one responsive dashboard.

## Live features

- Discover public repositories owned by `juanix1` directly from GitHub.
- Read recent commits and pull requests across the latest active repositories.
- Mark each repository as To do, In progress, Completed, Paused or Needs review.
- Search and filter repositories.
- Add, complete and delete development tasks with optional due dates and repository links.
- Responsive desktop/mobile layout and installable PWA foundation.
- GitHub requests that use a private token are handled by the serverless API, never browser code.

## Integrations

### GitHub public access

Public repositories work without credentials. The Vercel serverless endpoint is `/api/github`.

### Private GitHub repositories

Add a fine-grained or classic GitHub token as a server-side Vercel environment variable:

```text
GITHUB_TOKEN=your_token
```

Use the least privilege needed to read repository metadata, contents, commits and pull requests. Do not use a `VITE_` prefix for this secret. The API checks that the token belongs to `juanix1` before listing repositories.

### Current data persistence

Project status choices and tasks are saved locally and can sync across devices after Firebase is configured. Enable Google sign-in in Firebase Authentication, create the Firestore database, deploy `firestore.rules`, and add the Firebase web-app settings below as Vercel environment variables. The app stores the workspace at `users/{uid}/workspace/state`, protected by the owner-only rules.

### Deployment monitoring

The dashboard can read the latest deployment for each linked GitHub project when `VERCEL_TOKEN` and `VERCEL_TEAM_ID` are configured as server-side Vercel environment variables. Use a read-only Vercel token with access to the `njia1` team. No Vercel token is stored in the repository.

See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) for step-by-step setup of private GitHub access, Firebase cloud sync and Vercel deployment monitoring.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local` if you need server-side credentials for local API testing.
4. Start the frontend: `npm run dev`.
5. Create a production build: `npm run build`.

The Vite development server does not emulate Vercel serverless functions. During local development the dashboard falls back to GitHub's public API for public repositories and commit activity.

## Security

- Never commit `.env.local`, access tokens, webhook secrets or Firebase service-account JSON.
- Keep `GITHUB_TOKEN` and `VERCEL_TOKEN` server-side; never expose them through `VITE_*` variables.
- Configure Firestore security rules before storing personal data in Firebase.
- Repository activity is not proof that a feature is complete. Project status is explicitly selected by the owner.

## Current delivery status

The GitHub repository feed, activity view, project-status controls, task manager, Firebase Google sign-in/Firestore sync path and Vercel deployment dashboard are merged into `main`. GitHub Actions has passed the production build for the feature work. To activate every integration, configure the GitHub, Firebase and Vercel environment settings described above, confirm Vercel's production branch is `main`, then verify the production deployment.
