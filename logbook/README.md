# Logbook (home-screen app)

Plain HTML, CSS and JavaScript with no build step. GitHub Pages serves this folder at
https://arjun208shah-oss.github.io/planner/logbook/ and the owner installs it on an iPhone with Add to Home Screen.

## Making a change
1. Edit the files here. Shared app code is in `data.js`, `app.js`, `health.js`, `mind.js` and `style.css`. `solo.js` is the standalone layer: on-phone storage, backups, and the Ask Claude copy-and-paste step.
2. In `sw.js`, change the version in `const V='logbook-...'` to any new value. If you add or remove a file, update the `FILES` list too. Without this, phones keep running the old cached copy.
3. Test at phone size (390 px wide), including starting a workout and the Progress graphs. Then commit and push to `main`. Pages updates within about a minute.

## Rules
- The user's data lives only on their phone (localStorage key `redline.v1`; photos in IndexedDB `logbook`). Never rename those keys or change item ids, and keep old saved data loading.
- Nothing personal goes in this public repo.
- Health and training claims must come from the references in `data.js` (`REFS`). Never invent studies.
