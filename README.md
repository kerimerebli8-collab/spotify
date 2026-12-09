<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/55577c54-af1d-4030-8f88-98981834c025

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Deploy to GitHub Pages

The repository includes a GitHub Actions workflow for automatic deployment:

1. Open **Settings > Pages** in the GitHub repository.
2. Set **Build and deployment** to **GitHub Actions**.
3. Push changes to the `main` branch.

GitHub Pages deploys the browser/Firebase features. Upload, YouTube resolution,
AI lyrics, and AI playlists require the Express server and a host that supports
Node.js; they cannot run on static GitHub Pages.

## Personal app access

The app starts a private Firebase anonymous session automatically; it does not
show sign-in or account-creation screens. The session persists in the browser,
so data is associated with that browser installation.

In Firebase Console, open **Authentication > Sign-in method** and enable
**Anonymous**. Publish the updated `firestore.rules` so authenticated users can
read and write only their own data.
