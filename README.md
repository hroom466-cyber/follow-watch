# FollowWatch — independent hosting

This is the source of the FollowWatch Instagram tracker, exported from the latest published version. The four app files are ready to publish on GitHub Pages. No build, dependencies, server, Instagram password, external analytics or API key is required.

## Deploy with GitHub Free

1. Sign in to https://github.com/ or create a free account and verify your email.
2. Open https://github.com/new and create a public repository named `followwatch`. Set visibility to Public (GitHub Free Pages requires a public repo). Initialize with a README if desired.
3. Unzip this package. In the repository choose Add file > Upload files. Upload **index.html, app.js, tracker.js and style.css** from the extracted folder, at the repository root. Optionally upload this README. Commit the files to the main branch.
4. Repository Settings > Pages > Build and deployment > Source: Deploy from a branch. Set branch: main, folder: / (root), and save. When GitHub completes deployment, visit the URL displayed in Pages settings (normally https://YOUR-USERNAME.github.io/followwatch/).
5. Optional: enable Enforce HTTPS if the option is available.

Official documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Move your existing history (do this before starting new imports)

1. On your previous site, open Settings & data > Download backup.
2. Open your new site (or the separately supplied offline HTML file). Open Settings & data > Choose backup under Restore history and select the downloaded FollowWatch backup JSON. Confirm the replacement.
3. Check your follower counts and history. Import subsequent Instagram exports using Followers and following, All time, JSON.

The new versions accept the original FollowWatch v1 backup, including snapshot dates and existing manual exclusions. The automatic exact `__deleted__` prefix exclusion applies to every restored snapshot. Different hosts, browsers, browser profiles and file paths may have separate storage. Keep regular backups; the app does not sync between devices.

## Privacy

GitHub Pages is public: anyone may open the empty app or view its code. Each browser maintains its own imports and settings in local storage. The site does not transmit your data. Do NOT upload an Instagram ZIP, JSON, CSV, FollowWatch history backup, or any other private file to GitHub. Use the app's file picker to import these locally. The source package contains no personal data. Instagram profile links open Instagram only if you choose them.

## Offline use

Save FollowWatch_Offline.html to a stable folder and double-click to open it in a current desktop Chrome or Edge browser. It has all app code and styling embedded; no internet connection or separate server is required for local import and tracking. Instagram links require internet. Browser file-URL storage varies; use the same file location/profile and regularly download backups. If browser storage is blocked, use another supported browser or the hosted version. Always export a backup before clearing browser data.

Neither GitHub nor any other hosting provider offers a permanent availability guarantee. The offline file and source package let you recover independently.
