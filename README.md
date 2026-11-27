# AsYouWish

A lightweight multiplayer open-world exploration game. Create a room, invite up to 7 other players, and walk around together. There are no races, obstacles, scores, or timers.

```
backend/    Spring Boot 3.2 (Java 17): REST room API + WebSocket game server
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

## Explore with friends
1. Open the game in two or more browser windows.
2. Enter a username and create a room. Share the 5-letter code with friends so they can join.
3. The host clicks **Start exploring** to enter the world with everyone in the room.
4. Move with **W/A/S/D** or the arrow keys. Press **Space** to jump and use **Q/E** or mouse-drag to turn the camera.
5. Select **Leave room** at any time to return to the main menu.

Rooms support up to 8 players. Closing a tab removes that player; if the host leaves, another player becomes host. Empty rooms are deleted.

For other devices on your network, open `http://<LAN-IP>:5173` and allow ports 5173 and 8080 through your firewall. The frontend connects to the backend on the same host. To use a different backend, set `VITE_API_URL` and `VITE_WS_URL` in `frontend/.env`.

## How it works

The server manages room membership, host assignment, and the room lifecycle (`LOBBY → EXPLORING`). While a room is exploring, clients send player positions 20 times per second and the server relays them to the other players. Player movement and collision with the world are simulated on each client. The only world model is `frontend/public/models/ground.glb`.

### REST
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/rooms` | Create a room → `{code}` |
| GET | `/api/rooms/{code}` | Validate a room code |

### WebSocket `/ws` (JSON)
| Direction | Message |
|---|---|
| client → server | `{type:"join", code, name}`, `{type:"start"}`, `{type:"move", x,y,z,ry,j}` |
| server → client | `joined`, `lobby` (players, host, status), `explore` (player spawns), `state` (all positions), `error` |

### Code map
- `backend/.../service/RoomGameService.java` – room lifecycle and position relay
- `backend/.../service/RoomService.java`, `model/Room.java`, `model/Player.java` – room/player management
- `backend/.../ws/GameWebSocketHandler.java`, `controller/RoomController.java` – transport
- `frontend/src/game/CourseView.jsx` – loads the ground model
- `frontend/src/game/physics.js` – movement and ground collisions
- `frontend/src/game/LocalPlayer.jsx` / `RemotePlayer.jsx` / `CameraController.jsx`
- `frontend/src/net/` – socket manager, REST client, shared network state

## Custom characters

The game loads a `.glb` character from `frontend/public/models/characters/default.glb` when present, and falls back to a capsule otherwise. Configure its URL, scale, and orientation in `frontend/src/game/characterConfig.js`. Optional idle, run, and jump animations are detected by clip name.
