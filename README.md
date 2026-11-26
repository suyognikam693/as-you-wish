# Wobble Run – multiplayer obstacle racing (React Three Fiber + Spring Boot)

A browser-based 3D multiplayer obstacle race. Create a room, share the 5-letter code, race up to 8 players across floating platforms, and the first player over the finish line wins.

```
backend/    Spring Boot 3.2 (Java 17): REST room API + native WebSocket game server
frontend/   React 18 + Vite + Three.js (@react-three/fiber, drei)
```

## Requirements
- JDK 17+ and Maven 3.9+
- Node.js 18+ and npm

## Run it

**1. Backend** (port 8080)
```bash
cd backend
mvn spring-boot:run
```

**2. Frontend** (port 5173)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

## Test multiplayer locally
1. Open `http://localhost:5173` in **two or more browser windows**. Put them side by side: browsers pause rendering in hidden/background tabs, which freezes that player's movement. Separate windows (or one normal + one private window) avoid this.
2. Window 1: enter a username, click **Create room**. Copy the room code from the lobby.
3. Window 2+: enter a different username, type the code, click **Join room**.
4. In the host window click **Start game**. A 3-2-1 countdown runs, then everyone can move.
5. Race: **W/A/S/D or arrow keys** move, **Space** jumps, **Q/E** or **mouse-drag** rotate the camera.
6. Fall off a platform to respawn at the last checkpoint. The first player to reach the gold finish platform is declared the winner and everyone sees the results screen. The host can click **Back to lobby** to race again.

**Other devices on your network:** find your computer's LAN IP and open `http://<LAN-IP>:5173` on the other device (allow ports 5173 and 8080 through your firewall). The frontend automatically connects to the backend on the same host. To point elsewhere, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` / `VITE_WS_URL`.

Error cases to try: a wrong room code ("Room not found"), joining after the race started ("already started"), a 9th player ("Room is full"), closing a tab mid-race (the player disappears for everyone; if the host leaves, the next player becomes host; empty rooms are deleted).

## How it works

**Server-authoritative parts:** room membership and host, the race state machine (`LOBBY → COUNTDOWN → RACING → FINISHED`), the race start time, spawn assignment, the finish line check and the winner, and cleanup on disconnect.
**Client-predicted parts:** each client simulates its own movement/physics and reports its position 20×/second. The server sanity-checks reports (ignored unless racing, NaN/out-of-bounds, forward teleports) and rebroadcasts everyone's positions 20×/second. Remote players are eased toward the latest position on the client for smooth motion.
Moving obstacles (sliding walls, hammer) are a pure function of the server-synchronised race clock, so all players see them in (nearly) the same place.

### REST
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/rooms` | create a room → `{code}` |
| GET | `/api/rooms/{code}` | validate a code (404 not found, 409 started/full) |

### WebSocket `/ws` (JSON)
| Direction | Message |
|---|---|
| client → server | `{type:"join", code, name}`, `{type:"start"}` (host), `{type:"move", x,y,z,ry,j}`, `{type:"reset"}` (host, back to lobby) |
| server → client | `joined`, `lobby` (players, host, status), `countdown` (startAt, spawns), `go`, `state` (all positions), `raceEnd` (winner + ranking), `error` |

### Code map
- `backend/.../service/RaceService.java` – race state machine, 20 Hz tick, finish validation
- `backend/.../service/RoomService.java`, `model/Room.java`, `model/Player.java` – room/player management
- `backend/.../ws/GameWebSocketHandler.java`, `controller/RoomController.java` – transport
- `frontend/src/game/course.js` – **the course** (platforms, walls, moving obstacles, checkpoints)
- `frontend/src/game/physics.js` – gravity, jumping, box collisions (also rotating/moving boxes)
- `frontend/src/game/LocalPlayer.jsx` / `RemotePlayer.jsx` / `CameraController.jsx`
- `frontend/src/game/Character.jsx` + `characterConfig.js` – character model loading (separate from movement)
- `frontend/src/net/` – socket manager, REST client, shared mutable network state

If you change the finish platform in `course.js`, update `RaceCourse.java` (`FINISH_*`) to match.

## Adding a custom Blender character

Browsers can't load `.blend` files directly, so export to **glTF binary (`.glb`)**, which Three.js loads with `GLTFLoader`.

1. In Blender: make sure the character stands on the origin with its feet at Z=0 (Blender) and faces **−Y** (Blender front view) so it faces **+Z** in the game. Apply scale/rotation (`Ctrl+A → All Transforms`).
2. **File → Export → glTF 2.0 (.glb/.gltf)**. Format: *glTF Binary (.glb)*. Enable *Apply Modifiers*; under Animation enable it if you have clips. Keep *+Y Up* on.
   Or headless:
   ```bash
   blender -b my_character.blend --python frontend/scripts/export_blend_to_glb.py -- frontend/public/models/characters/default.glb
   ```
3. Save the file as `frontend/public/models/characters/default.glb` and reload the page. That's it; the capsule is replaced automatically.
4. Tweak in `frontend/src/game/characterConfig.js`: `scale` (the physics capsule is 1.6 units tall), `yOffset`, `rotationY` (use `Math.PI` if the model faces backwards), or `url` (use a different path/name; `null` forces the capsule). `VITE_CHARACTER_URL` also overrides the URL.
5. Optional animations: clips whose names contain `idle`, `run`/`walk`, `jump`/`fall` are played automatically for those states. Missing clips are fine.

If the file is missing or fails to load, the game falls back to the capsule, so the game never depends on a custom model.

## Known limitations (MVP)
- Movement is client-predicted; the server validates the finish and does basic sanity checks but is not a full anti-cheat simulation.
- Players don't collide with each other. State is in memory only (restarting the backend clears all rooms).
- The finish ends the race for everyone immediately (the winner is the first player over the line).
