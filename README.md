# 🚩 Land Grab

A real-life running game for you and your friends. The host draws the play area on **Apple Maps** (or Google Maps), everyone grabs a starting plot, then you **run around in real life**. Your phone's GPS moves you on the map, so you can capture land and steal it from each other.

## How to play

1. **Sign up / log in** and customize your avatar (skin, hair, eyes, mouth, hat, team color).
2. **Host a game** to get a 5-letter **room code**, and share it with friends so they can **join**.
3. The **host makes the map** in one of two ways:
   - **🚶 Walk to draw:** go to the place, tap **Walk to draw the map**, and walk around its edge. At each corner, tap **📍 Corner here** for a clean, exact shape. The game averages a few GPS readings at each corner. Without corner taps, the walked path is used instead. You can also film a video while walking.
   - **Tap corners** on the map (Apple Maps or Google Maps), with search, and drag them to adjust.

   Then a **3D flyover** shows the area as glowing walls among the real 3D buildings. The host taps **Confirm** or **Redo**. The area is split into land squares (10–100 m), and the recorded video is shared so friends can watch it (📹 Area video). Anyone can open the **🧊 3D view** later to see everyone's land in 3D.
4. Everyone **taps the map to pick a starting plot**.
5. The host starts the game, and everyone **runs in real life**:
   - Running outside your land leaves a **trail**.
   - Run back into your land to **close the loop**. The trail and everything inside it becomes yours, including your friends' land.
   - Step on someone else's trail to **cut it** ✂️ so they lose that loop.
6. Whoever has the most land when the timer runs out wins.

**Test mode** is off by default. The host can turn it on so players move with on-screen arrows or the keyboard (arrow keys/WASD) instead of running. This is only for trying the game at home.

## ✨ Extras

- **👥 Teams:** the host turns on Red vs Blue. Teammates share land, so they can't steal from or cut each other, and team scores are added up.
- **⚡ Power-ups (GPS games):** boxes appear on the map every ~45 s. Walk onto one to grab it.
  - 🛡️ **Shield** (60 s): your land can't be stolen and your trail can't be cut.
  - 💣 **Land bomb:** instantly claims a 5×5 block around it.
  - 🖌️ **Paint brush** (20 s): every square you step on becomes yours, with no loop needed.
  - 👻 **Ghost** (45 s): others can't see your trail and nobody can cut it.
- **🤖 Bots (GPS games):** the host adds up to 5 computer players that run, capture, chase trails and steal. You can play alone, or test at home in test mode.
- **⚡ Quick round:** a 3-minute game where power-ups and crown zones come much faster.
- **🔥 Combos:** capture again within 45 s to build a combo (x3, x4…) with a banner and bonus XP.
- **🥉 Ranks & streaks:** Bronze → Silver → Gold → Diamond by level; play every day for a streak bonus.
- **🏆 Weekly leaderboard:** "This week" and "All time" tabs.
- **🎮 Game look:** a dark game map (🗺️/🛰️ button for street or satellite), +N score pop-ups and screen shake when you're robbed.
- **⭐ Golden flags (QR games):** about one flag in four is worth 3 points.
- **💬 Chat & reactions:** room chat with a word filter, and emoji reactions that float above your avatar. The host can switch chat off.
- **🔊 Sounds:** captures, steals, cuts, power-ups, the countdown and the winner. Mute with the 🔊 button.
- **🏅 Progress:** XP and levels, badges, match history, and leaderboards.
- **🎁 Unlockable avatar items:** new hats (🧙 wizard Lv 3, ⚔️ viking Lv 5, 🥷 ninja Lv 7, 😇 halo Lv 10) and pets (🐱 cat Lv 2, 🐶 dog Lv 4, 🐲 dragon Lv 8). The server enforces the unlock levels.
- **📅 Daily challenges:** three a day (the same for everyone), each worth bonus XP.
- **📺 Watch mode:** tap **👀 Watch** with a room code to follow a game on a big screen without playing or sharing location.
- **🎉 Game feel:** a 3‑2‑1‑GO countdown, confetti for winners, and vibration on captures and steals (on phones that support it).
- **⏸️ Pause / resume:** the host can pause the game; the timer stops and nobody can capture until it resumes.
- **👑 Crown zone (GPS games, with power-ups on):** a glowing 3×3 zone appears a minute in, and a new one every few minutes after that. Stand in it for 10 seconds to win all its land.
- **🏃 Distance:** how far each player ran, shown in results, history and the profile. Running badges and a running challenge use it.
- **⭐ Saved play areas:** save a confirmed area by name and reload it later (up to 15).
- Play areas can have up to 500 corners.
- **🇸🇦 Arabic:** the full game in Arabic with a right-to-left layout and the Cairo font. Switch with the العربية / English button on the sign-in and home screens; Arabic is chosen automatically on Arabic phones. Translations live in `public/i18n.js`, and there's an Arabic privacy page.
- **📣 Sharing:** link previews for WhatsApp, Instagram and similar apps; an invite QR code and link (tap the room code); and a recap picture after each game.

## 📷 QR-code flag mode (no GPS needed)

Great for kids with Wi-Fi iPads, or for playing in a yard.

1. When hosting, choose **📷 QR-code flags**, pick how many flags, and tap **Make the flags**.
2. Tap **🖨️ Print the QR codes**, name the flags if you like (for example "Big tree"), then cut them out and hide them.
3. Start the game. Players tap **📷 Scan a flag** and point the camera at a code. They can also type the 6-letter code under it, or scan it with the iPad's own Camera app.
4. Scanning a free flag captures it, and scanning someone else's flag steals it. A freshly captured flag is protected for 20 seconds.
5. Whoever owns the most flags when the timer ends wins.

Players need internet, but not GPS or location access: home Wi-Fi in the yard, or a phone hotspot in the park.

## Google sign-in and saved accounts (Firebase, free)

With Firebase connected, players sign in with Google, and their name, avatar, wins and games are saved permanently in Firestore. This works even on hosts that wipe their files, like Render's free plan. Without it, the game falls back to username and password accounts stored on the server.

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a project (the free *Spark* plan; Analytics not needed).
2. **Build → Authentication → Get started → Google → Enable**, pick your support email, then **Save**.
3. **Authentication → Settings → Authorized domains → Add domain**, and add your site's domain (for example `land-grab-skmv.onrender.com`).
4. **Build → Firestore Database → Create database** (any location, *production mode*). Then open **Rules**, paste in the contents of [`firestore.rules`](firestore.rules) and click **Publish**.
5. **Project settings (⚙️) → Your apps → Web (`</>`)**: register the app and copy the `firebaseConfig` values.
6. Set the server's `FIREBASE_CONFIG` environment variable to that config as JSON, e.g. `{"apiKey":"…","authDomain":"…","projectId":"…","appId":"…"}`.

The web config is public by design (it identifies the project, it isn't a password). The Firestore rules are what protect the data: each person can only change their own profile, and player names can't be taken over.

## Map setup

The site uses the first map it finds set up: **Apple Maps**, then **Google Maps**, then free **OpenStreetMap**, which needs no setup.

### Apple Maps (MapKit JS)

You need an [Apple Developer account](https://developer.apple.com/programs/) ($99/year). The maps have a large free daily allowance and no separate billing.

1. In the Apple Developer site, go to **Certificates, Identifiers & Profiles → Identifiers**, click **+**, choose **Maps IDs** and create one (e.g. `maps.com.yourname.landgrab`).
2. Go to **Keys**, click **+**, tick **MapKit JS**, choose your Maps ID and create the key. **Download the `.p8` file** (you can only download it once) and note the **Key ID**.
3. Find your **Team ID** in the top-right of the developer site, or under Membership.
4. Start the server with:

```bash
APPLE_MAPKIT_TEAM_ID=ABCDE12345 \
APPLE_MAPKIT_KEY_ID=XYZ987WXYZ \
APPLE_MAPKIT_PRIVATE_KEY="$(cat AuthKey_XYZ987WXYZ.p8)" \
npm start
```

On a hosting site, add those three as environment variables and paste the whole `.p8` file contents as the private key.

Alternatively, create a ready-made **MapKit JS token** in the Apple Developer site (under *Maps → MapKit JS tokens*) and set just `APPLE_MAPKIT_TOKEN=...`. Those tokens expire, so the `.p8` way is easier long term.

### Google Maps

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create a project. Google asks for a billing card, and there is a monthly free allowance.
2. Enable the **Maps JavaScript API**. Also enable the **Geocoding API** if you want place search.
3. Create an **API key**. Under *Application restrictions*, choose *Websites* and add your site's address so nobody else can use it.
4. Start the server with the key:

```bash
GOOGLE_MAPS_API_KEY=your-key-here npm start
```

On a hosting site, add `GOOGLE_MAPS_API_KEY` as an environment variable.

## Run it locally

```bash
npm install
npm start
# open http://localhost:3000
```

## Publish it on Vercel (recommended)

On Vercel the game uses **Supabase** (free) for accounts, rooms, live updates and recorded videos. The database tables and the video storage folder are created automatically.

1. Go to [vercel.com](https://vercel.com) and sign up with GitHub.
2. Click **Add New → Project**, import this repository, and click **Deploy**. The page will say *"Supabase is not connected"*, which is expected at this point.
3. In the new project, open the **Storage** tab, choose **Supabase → Create** (free plan), and connect it to the project. Vercel adds all the Supabase settings automatically.
4. Go to **Deployments**, open the menu (⋯) on the latest one and click **Redeploy**.
5. Open your `https://your-project.vercel.app` link on your phone, then sign up and play.

Vercel publishes the **production branch** (normally `main`). If the game code is on another branch, either merge it into `main` or change it under **Settings → Environments → Production → Branch Tracking**.

**Notes:**
- Recorded videos are limited to **50 MB** on Supabase's free plan, which is about 8 minutes. Longer recordings still make the map; only the video isn't shared.
- If you connect Supabase yourself instead of through the Storage tab, add these environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `POSTGRES_URL` (the database's "Transaction pooler" connection string).
- If live updates don't arrive, check that Supabase → **Realtime → Settings** allows public channels.
- Apple or Google Maps keys go under Vercel **Settings → Environment Variables** (see *Map setup*).

## Publish it as a normal server (Render, Railway…)

The same code also runs as one long-running Node server with no Supabase needed. Live updates go over Socket.IO, and accounts are saved to a file (or to Postgres if `DATABASE_URL` is set).

Phones only share GPS and the camera with secure (`https://`) sites, so the game needs to be online to play outside.

1. Sign up at [render.com](https://render.com) with your GitHub account.
2. Click **New → Blueprint**, pick this repository, and choose the branch `claude/peaceful-lamport-lxjdb3` if Render asks.
3. Click **Apply**. Render installs everything and gives you a link like `https://land-grab-xxxx.onrender.com`.
4. Open that link on your phone and share it with friends.

To add Apple Maps or Google Maps later, open the service in Render, go to **Environment**, add the variables from *Map setup* above and save. Render restarts it automatically.

**Free plan limits:**
- The server sleeps after 15 minutes with nobody on it, and the first visit after that takes about a minute to wake up. Open the site a minute before you play.
- Accounts reset whenever Render restarts or redeploys the app, because the free plan has no permanent storage. To keep accounts, switch to the Starter plan ($7/month), add a **Disk** mounted at `/var/data`, and set `DATA_DIR=/var/data`.

## Tech

- `lib/game.js`: the game rules (land grid, trails, capturing loops, phases). Rooms are plain JSON, and the server is authoritative.
- `lib/api.js`: the HTTP API (accounts with scrypt-hashed passwords, rooms, game actions), shared by both hosting modes.
- `api/index.js`: the Vercel function, using Postgres + Supabase Realtime + Supabase Storage (`lib/store-pg.js`, `lib/supabase.js`).
- `server.js`: the long-running Node server, using Socket.IO + file/memory storage (`lib/store-memory.js`).
- `public/realtime.js`: live updates in the browser (Supabase or Socket.IO).
- `public/maps.js`: the map layer. It uses Apple Maps (MapKit JS) or Google Maps when set up, otherwise Leaflet/OpenStreetMap. The server signs the MapKit tokens at `/api/mapkit-token`.
- `public/app.js`: the single-page app (login, avatar, rooms, area recording, GPS tracking, game screen).
- `public/preview3d.js`: the 3D flyover (MapLibre GL + free OpenFreeMap 3D buildings, no key needed).
- Recorded videos are stored in `DATA_DIR/videos` while the room exists (max 200 MB each).
- `public/avatar.js`: the avatar options and SVG renderer, shared by the client and the server.
