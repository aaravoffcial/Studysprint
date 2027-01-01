# StudySprint

A responsive, offline-capable study tracker built with plain HTML, CSS, and JavaScript. No build step, account, or external libraries are needed.

## Start with a blank workspace

New installations have no sample blocks or study history. Each date has its own checklist. When a new day starts, StudySprint asks you to create a plan. Choose **Create blank plan**, **Copy last plan**, or **Carry unfinished**. Copying keeps block identities for streaks and starts the new day's completion state fresh. Choose **Later** to dismiss the prompt for that date.

- Use the date picker or arrows to browse past days and plan ahead. **Plan history** searches dates, notes, and block titles.
- Add blocks with a priority, or use **All blocks** to add an existing block to the selected date. Editing a block updates it wherever it is used.
- Expand **Daily study note** to save a note for a plan. Past completion toggles can be corrected. Future blocks can be completed when their date arrives.
- The activity panel shows your weekly goal, completed blocks, completion rate, and most studied category.

## Customize your defaults

Open **Settings → Customize app**. Choose the theme, accent color, dashboard background, default category, block duration, priority, focus timer, weekly goal, and timer sound. Show or hide the tips and activity sections and choose their order. **Save defaults** keeps these preferences in this browser. **Restore defaults** fills the form with the original choices, which you can then save.

## Background music

Open **Music** in the top bar, choose a soundscape, adjust the volume, and press **Play music**. Choose **Keep playing** to close the player while listening. Use **Turn off** or the close button on the floating music control to stop it. Closing the player with its top-right close button also stops music.

The three soundscapes are synthesized locally with Web Audio and work offline after installation. Playback never starts automatically. Browsers may pause audio when a device locks or the app is suspended. Track and volume preferences are saved with your other settings.

## Profile and study tips

Use **Your profile** in the top bar to add a display name, choose an illustrated avatar or initials, or upload a photo. Photos are cropped and resized locally. Your profile is optional.

The **Study tips** section shows a rotating daily tip. Browse with **Next tip**, save useful tips, and open **Saved tips** to review or remove them. Profiles and saved tips are included in the JSON backup.

Older data is migrated into date-specific plans. Explicitly marked sample dates and untouched example blocks are removed, while real records are kept. Previously daily blocks are included in today's migrated plan. Copy the plan on later days to continue the streak.

To erase your own study workspace, open **Settings → Clear all study data** and confirm. This removes blocks, daily plans, notes, and history while keeping preferences. Download a backup first if you want to keep your records.

## Files to publish

Keep these files together in the repository root.

```text
index.html
styles.css
app.js
ambient.js
manifest.json
sw.js
icon.svg
icon-192.png
icon-512.png
mountains.svg
```

The README is optional for the running app.

## Publish for free with GitHub Pages

1. Sign in to [GitHub](https://github.com/) and create a new repository named `studysprint`.
2. Choose **Public** for GitHub Free Pages hosting. Create the repository.
3. On the repository page, choose **Add file → Upload files**. Select all app files listed above. You can also include this README.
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

The focus timer plays a short built-in chime when it finishes. Use **Settings → Focus timer sound** to test or disable it. Audio requires browser support and may be delayed or muted when the app is in the background.

## Run locally

From the project folder, run:

```sh
python -m http.server 8000
```

On Windows, `py -m http.server 8000` also works if the Python launcher is installed. Open `http://localhost:8000/`. If the port is unavailable, use `8765` in the command and URL instead. Keep the terminal open while testing, and press Ctrl+C to stop the server.

Opening `index.html` directly can display the app, but installation and offline service workers require localhost or HTTPS.
