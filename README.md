# Project Monitor

A personal command centre for tracking software projects, GitHub activity, milestones and deployments.

> The current repository contains the first frontend foundation. GitHub live synchronization, Firebase authentication/database, deployment monitoring and WhatsApp notifications are not connected yet.

## Current foundation

- React + Vite + TypeScript
- Responsive dashboard designed for desktop and Android
- Installable PWA configuration
- Starter project list for Julius' repositories
- Explicit distinction between repository activity and verified feature completion
- Firebase environment-variable placeholders (no credentials committed)

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env.local` and add Firebase web-app configuration when a Firebase project is ready.
4. Start the development server: `npm run dev`
5. Create a production build: `npm run build`

## Planned integrations

1. GitHub authorization and webhook ingestion for pushes, branches, pull requests, merges and issues.
2. Firebase Authentication, Firestore and server-side event processing.
3. Vercel deployment status monitoring.
4. WhatsApp notifications through the official WhatsApp Cloud API.
5. Task and milestone tracking with manual/verified completion; commits alone never mark a feature complete.

## Security

- Never commit `.env.local`, service-account JSON files, access tokens or API secrets.
- GitHub tokens and webhook secrets must be handled server-side.
- Configure Firestore security rules before storing personal project data.

## Project status

This is an active starter implementation, not a fully connected monitoring service yet.
