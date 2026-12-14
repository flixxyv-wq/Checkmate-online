# Checkmate Online ♞

A premium-looking, browser-based multiplayer chess game for private matches between friends.

## Features

- Six interchangeable board styles: Emerald, Obsidian, Cyberpunk, Bloodstone, Frozen, Classic
- Four piece styles: Classic, Minimal, Royal Gold, Crystal
- Capture animations with adjustable effects
- Private six-character room codes and shareable invitation URLs
- Server-side chess.js legal move validation including castling, en passant and promotion
- Bullet, Blitz, Rapid, Classical and unlimited time controls
- Timed victories, checkmate, draw and resignation
- Reconnect with a locally saved room token, rematches and in-room chat
- Responsive mobile and desktop layout

## Run locally

Requires Node.js 20 or newer:

```sh
npm install
npm start
```

Open http://localhost:3000 in your browser.

## Deploy with Render

Create a Node web service connected to this repository:

- Build command: `npm install`
- Start command: `npm start`
- Health check: `/health`

Render sets the `PORT` environment variable automatically. Use one service instance: rooms are held in server memory and are not shared across instances.

## Current limitations

This is an initial playable release, not the entire planned progression system. Rooms are ephemeral and will be lost on a restart; player accounts, cosmetic shops, persistent records, spectators, matchmaking and advanced cinematic animations are future work. Free Render instances may spin down during periods of inactivity, which will reset in-memory rooms. The chess rules package is loaded in the browser through jsDelivr, so internet access to the CDN is required.

Only play private games with people you know. Room codes are invitations, not account-level authentication.
