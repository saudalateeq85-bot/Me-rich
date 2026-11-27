# 🚩 Land Grab

A real-world territory game for you and your friends. The host highlights an area on the map, everyone grabs a starting plot, then you **walk around with your phone** to capture land and steal it from each other.

## How to play

1. **Sign up / log in** and customize your avatar (skin, hair, eyes, mouth, hat, team color).
2. **Host a game** to get a 5-letter **room code**, and share it with friends so they can **join**.
3. The **host highlights the play area** by tapping corners on the map (a park, your block, a campus). It gets split into land squares (10–100 m).
4. Everyone **taps the map to pick a starting plot**.
5. The host starts the game, and then you **walk**:
   - Walking outside your land leaves a dashed **trail**.
   - Walk back into your land to **close the loop**. The trail and everything inside it becomes yours, including your friends' land.
   - Step on someone else's trail to **cut it** ✂️ so they lose that loop.
6. Whoever has the most land when the timer runs out wins.

**Test mode:** the host can allow "test mode" so you can move with on-screen arrows or the keyboard (arrow keys/WASD) instead of walking. This is handy for trying the game at home.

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
- Optional env vars: `PORT`, and `DATA_DIR` (where accounts are saved; defaults to `./data`)

## Tech

- `server.js`: Express + Socket.IO. It handles accounts (scrypt-hashed passwords), rooms, the land grid and the capture rules. The server is authoritative.
- `public/`: a single-page app using Leaflet maps (OpenStreetMap streets + Esri satellite).
- `public/avatar.js`: the avatar options and SVG renderer, shared by the client and the server.
