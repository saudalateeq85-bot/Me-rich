# 🚩 Land Grab

A real-life running game for you and your friends. The host draws the play area on **Apple Maps** (or Google Maps), everyone grabs a starting plot, then you **run around in real life**. Your phone's GPS moves you on the map, so you can capture land and steal it from each other.

## How to play

1. **Sign up / log in** and customize your avatar (skin, hair, eyes, mouth, hat, team color).
2. **Host a game** to get a 5-letter **room code**, and share it with friends so they can **join**.
3. The **host makes the map** in one of two ways:
   - **🔴 Record:** go to the place, press Record and run around its edge. The phone films with the camera and tracks GPS at the same time, and the GPS path becomes the play area. Keep the screen on, since the game asks the phone not to sleep.
   - **Tap corners** on the map (Apple Maps or Google Maps), with search, and drag them to adjust.

   Then a **3D flyover** shows the area as glowing walls among the real 3D buildings. The host taps **Confirm** or **Redo**. The area is split into land squares (10–100 m), and the recorded video is shared so friends can watch it (📹 Area video). Anyone can open the **🧊 3D view** later to see everyone's land in 3D.
4. Everyone **taps the map to pick a starting plot**.
5. The host starts the game, and everyone **runs in real life**:
   - Running outside your land leaves a **trail**.
   - Run back into your land to **close the loop**. The trail and everything inside it becomes yours, including your friends' land.
   - Step on someone else's trail to **cut it** ✂️ so they lose that loop.
6. Whoever has the most land when the timer runs out wins.

**Test mode** is off by default. The host can turn it on so players move with on-screen arrows or the keyboard (arrow keys/WASD) instead of running. This is only for trying the game at home.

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

## Playing on phones

Browsers only share GPS location over **HTTPS**, so for real outdoor games you need to deploy the site. Any Node.js host works (Render, Railway, Fly.io and similar):

- Build command: `npm install`
- Start command: `npm start`
- Env vars: the Apple or Google map settings above, `PORT`, and `DATA_DIR` (where accounts are saved; defaults to `./data`)

## Tech

- `server.js`: Express + Socket.IO. It handles accounts (scrypt-hashed passwords), rooms, the land grid and the capture rules. The server is authoritative.
- `public/maps.js`: the map layer. It uses Apple Maps (MapKit JS) or Google Maps when set up, otherwise Leaflet/OpenStreetMap. The server signs the MapKit tokens at `/api/mapkit-token`.
- `public/app.js`: the single-page app (login, avatar, rooms, area recording, GPS tracking, game screen).
- `public/preview3d.js`: the 3D flyover (MapLibre GL + free OpenFreeMap 3D buildings, no key needed).
- Recorded videos are stored in `DATA_DIR/videos` while the room exists (max 200 MB each).
- `public/avatar.js`: the avatar options and SVG renderer, shared by the client and the server.
