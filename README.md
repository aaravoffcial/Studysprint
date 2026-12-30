# StudySprint

A responsive, offline-capable study tracker built with plain HTML, CSS, and JavaScript. No build step, account, or external libraries are needed.

## Files to publish

Keep these files together in the repository root.

```text
index.html
styles.css
app.js
manifest.json
sw.js
icon.svg
icon-192.png
icon-512.png
```

The README is optional for the running app.

## Publish for free with GitHub Pages

1. Sign in to [GitHub](https://github.com/) and create a new repository named `studysprint`.
2. Choose **Public** for GitHub Free Pages hosting. Create the repository.
3. On the repository page, choose **Add file → Upload files**. Select the eight app files listed above. You can also include this README.
4. Commit the files to the `main` branch. If GitHub offers to create a branch, make sure the files are on the branch you intend to publish.
5. Open **Settings → Pages** in the repository.
6. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Choose `main` and `/ (root)`, then save.
7. Wait for the Pages deployment. The site can take several minutes to appear. The Pages settings show the published URL, usually `https://YOUR-USERNAME.github.io/studysprint/`.
8. Open that URL and test adding a block, completing it, refreshing the page, and downloading a backup. After the first successful online visit, test offline by reopening the page without a connection.

For later updates, edit or upload the changed files and commit them to the publishing branch. Increment the cache version in `sw.js` when changing the app shell.

Official guidance is available in [GitHub Pages publishing source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Download and restore personal data

1. Open **Settings → Download all my data**. The browser downloads a dated JSON file containing all StudySprint blocks, completion dates, streak information, and settings.
2. Keep that file somewhere you can find it. Your browser normally uses its Downloads folder.
3. On the destination device or browser, open the published StudySprint site.
4. Choose **Settings → Restore backup**, select the JSON file, and confirm the replacement.
5. Check your blocks and history after restoring.

Each browser profile stores its own data locally under `studysprint_data_v1`. GitHub Pages serves the app files and does not receive or sync this data. A localhost copy and the published site have separate storage, so export from localhost and restore on the published site to move your records. Clearing browser data can remove records. Keep backups and avoid committing personal backup JSON files to a public repository.

The download includes StudySprint data only. Browsers do not let the app read arbitrary files from a user's device.

## Install and use offline

Visit the HTTPS site once while online. Use the browser's **Install app** or **Add to Home Screen** option when available. On iPhone or iPad, use the browser's Share menu and **Add to Home Screen**. Offline use requires a browser with service worker support.

Daily notifications require browser permission and work while StudySprint is open. Browsers may limit background timers and notifications.

## Run locally

From the project folder, run:

```sh
python -m http.server 8000
```

On Windows, `py -m http.server 8000` also works if the Python launcher is installed. Open `http://localhost:8000/`. If the port is unavailable, use `8765` in the command and URL instead. Keep the terminal open while testing, and press Ctrl+C to stop the server.

Opening `index.html` directly can display the app, but installation and offline service workers require localhost or HTTPS.
