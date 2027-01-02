# Project Monitor — Integration Setup

Complete these settings in the Vercel project **project-monitor**. Never send tokens through chat or commit them to GitHub.

## 1. GitHub repository access

Public repositories work without a token. To include private repositories:

1. In GitHub, create a fine-grained personal access token for resource owner `juanix1`.
2. Grant access to the repositories you want Project Monitor to read.
3. Use read-only permissions:
   - Metadata: Read
   - Contents: Read
   - Pull requests: Read
4. In Vercel → Project Monitor → Settings → Environment Variables, add `GITHUB_TOKEN`.
5. Apply it to Production, Preview and Development as needed.

The API verifies that the token belongs to `juanix1`.

## 2. Vercel deployment status

1. Create a Vercel token with access to the `njia1` team and the minimum available permissions needed to read projects and deployments.
2. In Vercel → Project Monitor → Settings → Environment Variables, add:
   - `VERCEL_TOKEN`
   - `VERCEL_TEAM_ID` = `team_lQ2RVja0YswhGFO1aTubNbUD`
3. Apply both variables to the environments you use.

The dashboard will then show the latest deployment for GitHub-linked projects.

## 3. Firebase cloud sync

1. Create or select a Firebase project.
2. Register a Web App and copy its web configuration values into Vercel:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. In Firebase Authentication, enable Google as a sign-in provider.
4. Add the deployed Project Monitor domain to Firebase Authentication → Settings → Authorized domains.
5. Create a Cloud Firestore database.
6. Publish the repository's `firestore.rules` rules.
7. Redeploy Project Monitor after the environment variables are saved.

The app stores a signed-in owner's workspace at `users/{uid}/workspace/state`. The rules restrict access to the matching authenticated user. Without Firebase configuration, tasks and project statuses continue to work in the current browser only.

## 4. Deploy and verify

In Vercel → Project Monitor → Settings → Git, confirm the Production Branch is `main`. After environment variables are configured and the Vercel deployment limit permits a new build, redeploy from Vercel. Then verify:

- GitHub repository list includes the intended public/private repositories.
- Recent commits and pull requests load.
- Project status changes survive a refresh.
- Google sign-in works and task/status changes sync on a second device.
- The Deployments page shows current Vercel deployment states.

## Security notes

- Never use `VITE_GITHUB_TOKEN` or `VITE_VERCEL_TOKEN`; tokens must stay server-side.
- Never commit `.env.local`, service-account JSON or personal access tokens.
- If a token is exposed, revoke it immediately and create a replacement.
