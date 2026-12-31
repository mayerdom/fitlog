# fitlog

fitlog is a small, private workout tracker that runs in your browser. Workouts and exercise settings are saved on the device; there are no accounts, ads, analytics, subscriptions, or remote services. Once loaded and installed, the app works offline.

## Publish with GitHub Pages

No programming or command-line setup is needed. You will need a free GitHub account.

1. Download the project ZIP file and save it to your MacBook.
2. In Finder, open **Downloads** and double-click `fitlog.zip` to extract it.
3. Sign in at [github.com](https://github.com) and create a new repository named `fitlog`. A public repository is needed for free GitHub Pages hosting.
4. Open the new repository. Choose **Add file → Upload files**.
5. Open the extracted `fitlog` folder and upload its contents, including `index.html` and the complete `icons` folder. Do not upload only the outer folder: `index.html` must be in the repository's main directory.
6. Select **Commit changes** to save the uploaded files.
7. In the repository, open **Settings → Pages**.
8. Under **Build and deployment**, choose **Deploy from a branch**.
9. Choose the `main` branch and the `/ (root)` folder, then select **Save**.
10. Wait a minute, then revisit **Settings → Pages**. GitHub will show the published HTTPS address, usually `https://YOUR-USERNAME.github.io/fitlog/`.

The app uses relative file paths and supports this repository URL format. The service worker requires HTTPS; GitHub Pages provides it automatically.

## Install on the phone

1. Connect to the internet and open the published HTTPS address in **Google Chrome** on the phone.
2. Wait for fitlog to finish loading once. Chrome may offer **Install app**; otherwise open the three-dot menu and choose **Install app** or **Add to Home screen**.
3. Confirm the installation. Open fitlog from its new home-screen icon; it opens in its own app window.
4. While online, open fitlog once and wait a few seconds for offline files to cache. Then enable Airplane mode and reopen it to confirm it works offline.

The app and its installable icon work best when accessed using the HTTPS address, not a local file.

## Using fitlog

- **Training:** choose **Log Workout**, select an exercise, enter today's reps or tap a quick suggestion, then save. You can also tap an exercise's daily-goal card to log it directly. Use **Add previous workout** beside Recent workouts to choose an exercise and date for an entry you missed. Recent workouts shows the latest three; **view more** expands to workouts from the last 30 days. Use the pen and trash icons to edit or delete an entry.
- **Settings:** use **Inactivate** below an exercise’s × to temporarily hide it from daily goals and workout logging; **Reactivate** restores it. The × archives it from active settings. Inactive and archived exercises retain their existing entries and remain selectable in Statistics when they have workout data.
- New installs include **Push-ups** (goal 100; suggestions 10, 20, 30), **Pull-ups** (goal 20; suggestions 3, 5, 8), and **Biceps curls** (goal 40; suggestions 10, 12, 15). Existing Squats records are preserved when updating.
- **Statistics:** select an exercise with recorded workouts, then choose **W** (week), **M** (month), or **J** (year). Use **today** (above the next-period arrow) to return to the current period, use the arrows, or swipe horizontally on the chart to move between periods. Bars use light gray up to the goal and dark gray above it. Charts fit the screen, show period totals and averages, and use whole-number vertical-axis labels. Press and hold a chart bar to see its date and value in reps; release to dismiss it.
- **Settings:** rename exercises, change separate daily goals and quick-entry suggestions, temporarily inactivate/reactivate an exercise, or add an exercise. The × archives an exercise from active settings; archived or inactive exercise history remains available in Statistics when there are recorded workouts. **Export backup** downloads a JSON copy. **Import backup** validates a JSON backup and asks before replacing the data on this device.

## Statistics and goal behavior

Charts use repetition totals for individual days in weekly and monthly views. The yearly view shows an average per day for each month, rather than monthly totals. Average lines include rest days as zero. Completed periods use every calendar day; the current week, month, and year use only elapsed days through today. Future days/months are omitted from current-period bars. Yearly averages are weighted by elapsed calendar days, so month lengths are accounted for.

The currently configured exercise goal is used for historical charts as well as today's progress. A goal change does not rewrite workout history.

All data is held in this browser's local storage. Clearing browser/site data can erase it, so export backups regularly. Importing replaces the current device data; keep a backup if you may need the existing records. Data is not synchronized between devices automatically.

## Files

- `index.html`, `style.css`, `app.js`, `core.js`: app interface, behavior, persistence, and statistics.
- `manifest.webmanifest`, `sw.js`: install metadata and offline app-shell cache.
- `icons/`: FITLOG wordmark and Android launcher icon sizes.
- `tests/core.test.js`: dependency-free tests for date and statistics calculations.
