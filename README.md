# The Dugout (Practice Plan Builder)

This repository holds two versions of the app:

| Folder | What it is |
|---|---|
| **`app/`** | **The standalone team app** (the one heading to the app stores). Any coach sets up their own team: name, logo, colors, coaches and team rules. It has a built-in drill library, a practice planner, a roster, and game lineups with printable cards. No Google Sheet needed. |
| root files (`Code.gs`, `Index.html`, `live*.{js,html}`) | The original East Boise version, which uses a Google Sheet as its drill database. Details below. |

## The standalone app (`app/`)

Plain HTML, CSS and JavaScript with no build step. Open `app/index.html` in a browser to run it.

**What it does**
- **First-run setup:** team name, age group, season, home field, logo upload (team colors are suggested from the logo), coaches, and up to 5 team rules.
- **Practice:** a starter library of 43 drills (edit or hide any of them, or add your own), plus import from a spreadsheet by pasting or from a CSV. Build plans with blocks, station rotations and timing, save and reuse them, and export them as a PDF.
- **Roster:** players with jersey number, positions in order of preference, bats/throws, age/grade, guardian contact and notes. Players can be marked active or inactive, and the roster prints with or without contact info.
- **Games:** opponent, date, home/away, number of innings, and 3 or 4 outfielders. You choose who's playing and set the batting order and every inning's positions.
  - **⚡ Auto-fill** keeps any spots you set, rotates the bench fairly and uses each player's preferred positions. It also caps pitching at 3 innings.
  - A check row flags open or doubled positions, and warnings point out uneven bench time.
  - A field diagram shows each inning.
  - Exports: a **lineup card** PDF (landscape, every inning) and **umpire exchange cards** (2 per page).
- **Team tab:** edit everything from setup, import or export drills, download or restore a backup, or erase everything.

**Where data is saved** (`app/js/store.js`)
- Inside claude.ai, each coach's data is kept in their own private store on the published page.
- Anywhere else, it's kept in the browser's local storage on that device. A phone app build will use the same API and can be moved to a cloud backend later.

**Files**
`js/util.js` helpers · `js/store.js` storage · `js/starter-drills.js` library · `js/pdf.js` print/PDF · `js/team.js` setup, settings and backup · `js/practice.js` planner · `js/roster.js` · `js/games.js` lineups · `js/app.js` startup and tabs.

**Tests:** `tools/test/app/` contains Playwright scripts. `t1`/`t2` run on this device's storage; `t3` runs against a simulated claude.ai store from `mockdb.js`.

---

## Original Google Sheet version

A web app that lives **inside your Google Sheet** (Google Apps Script), so the sheet *is* the drill database:

| You do this… | …and this happens |
|---|---|
| Add / edit / delete a drill in the app | It's written to the sheet right away, next to the other drills in the same Phase + Area |
| Edit the sheet directly | The app picks up the change within ~20 seconds |
| Paste links (YouTube, Facebook/Instagram/TikTok reels, coaching sites) | Claude reads the page and drafts Phase / Area / Drill / Details. You review it, then save it to the sheet |
| Build a plan | Times are added up automatically. Station rotations show the groups and how they rotate. You can add a coach and notes for each drill |
| Export PDF | Downloads a one-page plan and saves a copy in Drive › **Practice Plans** |
| 💾 Save plan | Saves it to a **Saved Plans** tab so you can open and reuse it later |

## Setup (about 5 minutes)

1. Open your drills Google Sheet (the 10u 1 Hr Workouts sheet).
   (Starting over? Make a new sheet and use **File → Import** to bring in `drills-seed.csv`.)
2. **Extensions → Apps Script.**
3. In the editor:
   - Replace everything in `Code.gs` with this folder's **Code.gs**.
   - Click **＋ → HTML**, name it `Index` (exactly), and paste in **Index.html**.
   - ⚙ **Project Settings** → tick **Show "appsscript.json"**. Open it and paste in **appsscript.json**.
4. Click 💾 **Save**. Then go to **Deploy → New deployment → ⚙ Web app**:
   - *Execute as:* **Me**  *Who has access:* **Only myself** (or "Anyone in [your domain]" or "Anyone with a Google account" to share it with other coaches)
   - Click **Deploy**, approve the permissions, and copy the **Web app URL**. Bookmark it on your phone too.
5. Reload the sheet. A **⚾ Practice Planner** menu appears, with "Open the app" and "Set Claude API key".

### Turn on link → drill import (Claude)
1. Get an API key at <https://platform.claude.com> → API Keys.
2. In the sheet: **⚾ Practice Planner → Set Claude API key** and paste it. It's stored privately in the script's properties, not in the sheet.

Each link costs about a cent or two. It uses Claude Opus 5.5 with low effort. To change the model, edit `CLAUDE_MODEL` at the top of `Code.gs`.

## Notes
- **The sheet layout stays the same.** The app finds the header row (`Phase | Area of Focus | Drill / Activity | Details & Instructions | Link`) on its own, and reads "The Standard" lines above it for the app banner and the PDF.
  You can move or add columns. Just keep those header names.
- **Facebook/Instagram links** usually show very little text to scripts. The app warns you when that happens. Type a short note in the "Optional note" box (e.g. "one-knee fielding progression"), then run it again or edit the draft. YouTube links work best because the full video description is read.
- **After you change the code**, go to **Deploy → Manage deployments → ✏ → Version: New version → Deploy** so the web app URL serves the update.
- The plan you're working on is auto-saved in your browser. Use 💾 Save to keep it in the sheet.

## Hosting the app on GitHub Pages

`.github/workflows/pages.yml` publishes the `app/` folder as a website on every push to `main`.

One-time setup on GitHub:
1. Open the repository's **Settings > Pages**.
2. Under **Build and deployment > Source**, choose **GitHub Actions**.
3. Go to the **Actions** tab, open **Deploy app to GitHub Pages**, and click **Run workflow** (or push any change to `app/`).

The site appears at `https://<your-username>.github.io/practice-plan-builder/`.
GitHub Pages is free for public repositories; a private repository needs a paid GitHub plan (Pro, Team or Enterprise).

On the hosted site each coach's team, drills, plans and roster are saved in their own browser (on that device).
The "From a link" AI drill import only works in the Claude-hosted version.

## Installing on a phone

The GitHub Pages site is an installable web app (manifest + offline service worker in `app/`).
- **iPhone (Safari):** open the site, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** open the site, tap the **⋮** menu, then **Install app** (or **Add to Home screen**).

It opens full screen with its own icon and works offline once it has been opened online.
