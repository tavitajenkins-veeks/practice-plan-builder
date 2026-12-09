# Practice Plan Builder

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
