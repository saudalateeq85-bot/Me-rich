# Build Land Grab in Lovable

Paste these into Lovable **one at a time**, in order. Wait for each one to finish and try it before sending the next. If something breaks, tell Lovable what you see (e.g. "the map is blank") before moving on.

Before you start: in your Lovable project, turn on **Lovable Cloud** (the built-in database and backend). Prompt 1 needs it.

---

## Prompt 1: accounts, avatars and rooms

```
Build a mobile-first multiplayer web game called "Land Grab": a real-life running game where friends capture land on a real map by running around with their phones. Use Lovable Cloud (Supabase) for auth, database and realtime. Dark navy theme (#0f1724 background, #ffcc33 yellow accent), rounded cards, the "Fredoka" font for headings and "Inter" for text.

1. AUTH: sign up / log in with a username and password (use Supabase auth with email = "<username>@landgrab.local" behind the scenes so players only see a username). Usernames: 3–16 letters, numbers or _.

2. AVATAR: each player designs a cartoon avatar drawn as an SVG (a circle head on a shirt), with options for skin tone (6), team color (12 bright colors), hair style (none, short, spiky, long, curly), hair color (7), eyes (dots, happy, wink, sleepy, cool sunglasses), mouth (smile, grin, open, flat, tongue) and hat (none, cap, crown, beanie, party hat, headphones). Add a Randomize button and save the avatar to the player's profile. Show a stats line: wins and games played.

3. ROOMS: a home screen with "Host a game" and "Join" (enter a 5-letter room code made of letters A–Z without I/O and digits 2–9). Max 12 players per room. Each player gets a unique team color in the room (their avatar color, or the next free color if taken). Show the room code in a pill at the top of the game screen; tapping it opens the phone's share sheet. Show a list of players with avatar, name, crown for the host, and score. Use Supabase Realtime so everyone sees changes instantly. If the host leaves, make the next player host.

4. GAME SCREEN: a full-screen map using Leaflet with OpenStreetMap tiles plus a satellite toggle (Esri World Imagery tiles), a "center on me" button, and a bottom sheet with the current step's controls. Show every player's avatar as a round marker with their name, moving live (players broadcast their GPS position over a Realtime channel every few seconds; positions don't need saving).

Room phases: "setup" (host makes the play area), "claiming" (everyone picks starting land), "playing" (timer running), "ended" (results). Build the screens for each phase; the game rules come in the next prompt.
```

---

## Prompt 2: the play area and the land grid

```
Add the play area to Land Grab.

SETUP PHASE (host only): the host makes the play area by tapping corners on the map (draggable, with Undo and Clear, and a place search box). Settings: land square size (10, 15, 20, 30, 50 or 100 m; default 20), game length (5–120 min; default 15), and "Allow test mode" (off by default). A "Confirm area" button saves it.

LAND GRID: when the area is confirmed, split its bounding box into square cells of the chosen size in meters (use 111320 m per degree of latitude and 111320*cos(latitude) per degree of longitude). A cell is "inside" if its center is inside the polygon. Reject areas with fewer than 25 or more than 12000 inside cells, with a friendly message suggesting another land size. Store the grid (origin, cell size, cols, rows, which cells are inside) and an owners array (which player owns each cell) on the room.

On the map, dim everything outside the area, outline the area in glowing yellow, and draw owned cells as squares filled with their owner's team color (55% opacity).

CLAIMING PHASE: each player taps the map inside the area to claim a 3×3 block of cells as starting land (only cells inside the area; it fails if it overlaps someone else's land; tapping again moves it). The host then taps "Start game". Players who didn't pick get a random free spot.
```

---

## Prompt 3: running and capturing land (the core rules)

```
Add the core Land Grab rules. These must run on the server, in a Supabase Edge Function that locks the room row (SELECT ... FOR UPDATE in a transaction, or an equivalent Postgres function) so two players moving at once can't corrupt the board. After each change, broadcast what changed (changed cells, scores, trails, event messages) on the room's Realtime channel.

While playing, each phone watches GPS (navigator.geolocation.watchPosition, high accuracy), ignores readings worse than 40 m, and sends a "move" to the server only when the player enters a new cell (or every 15 s). Keep the screen awake with the Wake Lock API.

RULES when a player moves into a cell (if they skipped cells, process every cell on the straight line between the last cell and the new one; if the jump is more than 20 cells, treat it as a teleport and only process the new cell):
1. Ignore cells outside the play area.
2. If the cell is part of ANOTHER player's trail, that player's trail is cut: their trail is erased. Show "✂️ A cut B's trail!".
3. If the cell is the player's OWN land and they have a trail: CLOSE THE LOOP. Flood-fill from outside the grid (4-directional), treating the player's land and trail cells as walls. Every inside cell that was NOT reached and isn't already theirs becomes theirs, including other players' land (stolen). Then erase their trail. Show "A captured N cells (stole X from B)!".
4. Else if the player has no land and no trail (they lost everything), they claim that cell directly so they can rebuild.
5. Else add the cell to the player's trail (if it isn't already in it).

Score = number of cells owned. Draw trails as dashed squares in the player's color at 22% opacity. Show a countdown timer at the top. When time runs out (check on every request, since there are no server timers), end the game: rank players by cells and add a win to the winner and a game to everyone. Show a results screen with the winner's avatar, a crown, a podium list, and buttons "Play again" (same area, board reset) and "New area" for the host.

TEST MODE: if the host allowed it, players can switch between "Run (GPS)" and "Test mode", where on-screen arrow buttons (and the arrow/WASD keys) move them 0.7 cell per press, starting on their own land.
```

---

## Prompt 4: record the area by running it, then confirm in 3D

```
Add a better way to make the play area in Land Grab.

RECORD: in setup, the host gets a big red "🔴 Record the area" button. Recording does two things at once:
- Films with the back camera (getUserMedia facingMode "environment", MediaRecorder at ~0.8 Mbps; pick a supported type: video/mp4, then video/webm), shown as a small picture-in-picture preview.
- Tracks GPS: keep points with accuracy ≤ 35 m that are ≥ 3 m from the last point, draw the path live on the map, and show a top bar with a blinking REC dot, time, distance run, and GPS accuracy.
Show a tip: "Run around the edge of your play area", then "Keep going… X m back to where you started", then "✅ You're back at the start — tap Stop!" once they're within 20 m of the start after 60 m. Buttons: Cancel and "Stop & make map".
On stop, simplify the path with Douglas–Peucker (3 m tolerance, increase until ≤ 150 points) and use it as the area. If the recording is under 30 m, say it's too short. If they stopped more than 40 m from the start, say the ends were joined.

3D CONFIRM: before saving any area (recorded or tapped), show a full-screen 3D flyover using MapLibre GL with the free OpenFreeMap "liberty" style (https://tiles.openfreemap.org/styles/liberty), which has 3D buildings, at pitch 60, slowly rotating. Draw the area as a translucent yellow floor, a glowing outline, and 14 m tall yellow extruded walls along each edge. Show the area in m² and the distance around it. Buttons: "Redo" and "Confirm area". If the style fails to load in 5 s, fall back to a plain dark background with the same walls.

VIDEO: after confirming, upload the recorded video to Supabase Storage (public bucket "videos", 50 MB limit; if bigger, skip and say the area is still saved) and save its URL on the room. All players get a "📹 Area video" button to watch it, and a "🧊 3D view" button that opens the same 3D view showing everyone's land as 3 m tall colored blocks.
```

---

## Then publish

Click **Publish** (top right) in Lovable. You get a `https://your-game.lovable.app` link. Send it to friends and family, then everyone signs up and joins your room code.

**Test before game day:** turn on test mode and play a round with two phones at home, then do one real recording outside.
