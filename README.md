# BoxFight.io 🎮

A browser-based build-and-shoot game inspired by box fight mechanics. Play in your browser — no downloads needed.

---

## 🕹️ Game Modes

- **Practice Mode** — Free build and shoot in the arena solo
- **Private Match vs Bot** — 1v1 against an AI that builds walls, strafes, retreats, and fights back

## ⌨️ Controls

| Key | Action |
|-----|--------|
| WASD | Move |
| Mouse | Aim / Look |
| Left Click | Shoot (or Place structure in build mode) |
| F | Toggle Build Mode |
| Q | Select Wall |
| E | Select Ramp |
| C | Select Floor |
| R | Select Roof (in build mode) / Reload (in combat) |
| G | Reset all structures |
| 1-4 | Switch Weapon (AR / Shotgun / SMG / Sniper) |
| Space | Jump |
| Shift | Sprint |
| ESC | Unlock mouse |

---

## 🚀 How to Host on GitHub Pages

### Step 1 — Create a GitHub repo

1. Go to [github.com](https://github.com) and sign in
2. Click **New repository**
3. Name it anything — e.g. `boxfight` or `my-game`
4. Set it to **Public**
5. Click **Create repository**

### Step 2 — Upload your files

You have two options:

#### Option A: Drag and Drop (easiest)
1. Open your new repo on GitHub
2. Click **uploading an existing file**
3. Drag your entire `boxfight` folder's contents in:
   - `index.html`
   - `css/style.css`
   - `js/weapons.js`
   - `js/building.js`
   - `js/physics.js`
   - `js/bot.js`
   - `js/player.js`
   - `js/game.js`
4. Make sure `css/` and `js/` are folders, not flat files
5. Click **Commit changes**

#### Option B: Git CLI
```bash
cd boxfight
git init
git add .
git commit -m "Initial BoxFight game"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### Step 3 — Enable GitHub Pages

1. In your repo, go to **Settings** → **Pages** (left sidebar)
2. Under **Source**, select **Deploy from a branch**
3. Choose branch: `main`, folder: `/ (root)`
4. Click **Save**

### Step 4 — Get your URL

After ~60 seconds, your game will be live at:

```
https://YOUR_USERNAME.github.io/YOUR_REPO_NAME/
```

That's it! Share that link with anyone — it works on any browser.

---

## 📁 File Structure

```
boxfight/
├── index.html          ← Main page, HUD, menus
├── css/
│   └── style.css       ← All game styles
└── js/
    ├── weapons.js      ← Weapon stats & fire logic
    ├── building.js     ← Wall/ramp/floor/roof placement
    ├── physics.js      ← Gravity, jumping, collision
    ├── bot.js          ← Bot AI state machine
    ├── player.js       ← First-person controller
    └── game.js         ← Main loop, scene, round manager
```

## 🔧 Expanding the Game

Some ideas to build on this foundation:

- **More weapons** — Add to `WEAPONS` object in `weapons.js`
- **Bot difficulty levels** — Adjust `aggressionLevel` and `buildCooldown` in `bot.js`
- **Health pickups** — Spawn meshes in `game.js`, check proximity in the loop
- **Multiplayer** — Add a WebSocket server (e.g. with Node.js + Socket.io) and sync positions
- **Sound effects** — Use the Web Audio API or Howler.js
- **Mobile controls** — Add touch joystick overlays
