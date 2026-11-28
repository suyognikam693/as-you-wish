package com.stumble.race.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.stumble.race.exception.GameException;
import com.stumble.race.game.OpenWorld;
import com.stumble.race.model.Player;
import com.stumble.race.model.Room;
import com.stumble.race.model.RoomStatus;
import com.stumble.race.model.Zombie;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.WebSocketSession;

/**
 * Room lifecycle, player position relay, and shared zombie-wave simulation.
 */
@Service
public class RoomGameService {
    private static final Logger log = LoggerFactory.getLogger(RoomGameService.class);
    private static final int ZOMBIES_PER_ROUND = 10;
    private static final int MAX_ACTIVE_ZOMBIES = 3;
    private static final double ZOMBIE_TOUCH_DISTANCE = 1.15;
    private static final double ZOMBIE_SEPARATION_DISTANCE = 0.9;
    private static final double ZOMBIE_SPAWN_MIN_DISTANCE = 40;
    private static final double ZOMBIE_SPAWN_MAX_DISTANCE = 50;
    private static final long SHOT_COOLDOWN_MS = 200;
    private static final double SHOT_RANGE = 35;
    private static final double SHOT_RADIUS = 1.1;

    private final RoomService roomService;
    private final ObjectMapper mapper = new ObjectMapper();

    public RoomGameService(RoomService roomService) {
        this.roomService = roomService;
    }

    // ---------------------------------------------------------------- lobby

    public Player join(WebSocketSession session, String code, String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.isEmpty()) throw new GameException("Please enter a username");
        if (name.length() > 16) name = name.substring(0, 16);

        Room room = roomService.find(code).orElseThrow(() -> new GameException("Room not found"));
        synchronized (room) {
            if (room.getStatus() != RoomStatus.LOBBY) throw new GameException("That room is already exploring");
            if (room.size() >= Room.MAX_PLAYERS) throw new GameException("Room is full");

            Player p = new Player(UUID.randomUUID().toString().substring(0, 8), name, session);
            room.addPlayer(p);

            ObjectNode joined = obj("joined");
            joined.put("id", p.getId());
            joined.put("code", room.getCode());
            p.send(joined.toString());

            broadcastLobby(room);
            return p;
        }
    }

    public void leave(Player p) {
        Room room = p.getRoom();
        if (room == null) return;
        synchronized (room) {
            room.removePlayer(p.getId());
            if (room.isEmpty()) {
                roomService.remove(room);
                return;
            }
            broadcastLobby(room); // also carries the new host if the host left
        }
    }

    // ------------------------------------------------------------- exploration

    public void start(Player p) {
        Room room = p.getRoom();
        synchronized (room) {
            if (!p.getId().equals(room.getHostId())) throw new GameException("Only the host can start the game");
            if (room.getStatus() != RoomStatus.LOBBY) throw new GameException("The world is already open");

            ObjectNode msg = obj("explore");
            ArrayNode arr = msg.putArray("players");
            int i = 0;
            for (Player pl : room.getPlayers()) {
                double[] spawn = OpenWorld.spawn(i++);
                pl.resetPosition(spawn);
                ObjectNode o = arr.addObject();
                o.put("id", pl.getId());
                o.put("name", pl.getName());
                ArrayNode s = o.putArray("spawn");
                s.add(spawn[0]).add(spawn[1]).add(spawn[2]);
            }
            room.resetHorde();
            spawnZombies(room);
            addHordeFields(msg, room);
            room.setStatus(RoomStatus.EXPLORING);
            broadcast(room, msg);
        }
    }

    /** Client-reported position, relayed to the other players in the room. */
    public void move(Player p, JsonNode m) {
        Room room = p.getRoom();
        synchronized (room) {
            if (room.getStatus() != RoomStatus.EXPLORING || room.isGameOver()) return;

            double x = m.path("x").asDouble(Double.NaN);
            double y = m.path("y").asDouble(Double.NaN);
            double z = m.path("z").asDouble(Double.NaN);
            double ry = m.path("ry").asDouble(0);
            if (!Double.isFinite(x) || !Double.isFinite(y) || !Double.isFinite(z) || !Double.isFinite(ry)) return;
            if (Math.abs(x) > 200 || Math.abs(z) > 200 || y < -80 || y > 80) return;

            p.setPosition(x, y, z, ry, m.path("j").asBoolean(false));
        }
    }

    /** A room-shared shot; the server determines whether the aim ray intersects a zombie. */
    public void shoot(Player p, JsonNode m) {
        Room room = p.getRoom();
        synchronized (room) {
            if (room.getStatus() != RoomStatus.EXPLORING || room.isGameOver()) return;

            double yaw = m.path("yaw").asDouble(Double.NaN);
            if (!Double.isFinite(yaw)) return;
            long now = System.currentTimeMillis();
            if (now - p.getLastShotAt() < SHOT_COOLDOWN_MS) return;
            p.setLastShotAt(now);

            double dx = Math.sin(yaw);
            double dz = Math.cos(yaw);
            Zombie hit = null;
            double nearest = SHOT_RANGE;
            for (Zombie zombie : room.getZombies()) {
                double zx = zombie.getX() - p.getX();
                double zz = zombie.getZ() - p.getZ();
                double along = zx * dx + zz * dz;
                double across = Math.abs(zx * dz - zz * dx);
                if (along >= 0 && along <= nearest && across <= SHOT_RADIUS) {
                    nearest = along;
                    hit = zombie;
                }
            }

            ObjectNode result = obj("shot");
            result.put("hit", hit != null);
            if (hit != null) {
                int health = hit.takeDamage();
                result.put("health", health);
                if (health <= 0) {
                    room.getZombies().remove(hit);
                    room.zombieKilled();
                }
                broadcastHorde(room);
            }
            p.send(result.toString());
        }
    }

    // ----------------------------------------------------------------- tick

    /** 20 Hz position relay for players exploring. */
    @Scheduled(fixedRate = 50)
    public void tick() {
        for (Room room : roomService.all()) {
            try {
                synchronized (room) {
                    if (room.getStatus() == RoomStatus.EXPLORING) {
                        boolean hordeChanged = false;
                        if (!room.isGameOver()) {
                            moveZombies(room);
                            hordeChanged = spawnZombies(room);
                            if (touchingPlayer(room)) {
                                room.setGameOver();
                                hordeChanged = true;
                            }
                        }
                        broadcastState(room);
                        if (hordeChanged) broadcastHorde(room);
                    }
                }
            } catch (RuntimeException e) {
                log.warn("tick failed for room {}", room.getCode(), e);
            }
        }
    }

    // -------------------------------------------------------------- helpers

    private void broadcastState(Room room) {
        ObjectNode msg = obj("state");
        ArrayNode arr = msg.putArray("players");
        for (Player p : room.getPlayers()) {
            ObjectNode o = arr.addObject();
            o.put("id", p.getId());
            o.put("x", p.getX());
            o.put("y", p.getY());
            o.put("z", p.getZ());
            o.put("ry", p.getRy());
            o.put("j", p.isJumping());
        }
        addHordeFields(msg, room);
        broadcast(room, msg);
    }

    private boolean spawnZombies(Room room) {
        List<Player> players = room.getPlayers();
        boolean spawned = false;
        while (players.size() > 0
                && room.getZombies().size() < MAX_ACTIVE_ZOMBIES
                && room.getSpawnedThisRound() < ZOMBIES_PER_ROUND) {
            int playerIndex = room.getSpawnedThisRound() % players.size();
            Player target = players.get(playerIndex);
            ThreadLocalRandom random = ThreadLocalRandom.current();
            double angle = random.nextDouble(0, Math.PI * 2);
            double distance = random.nextDouble(ZOMBIE_SPAWN_MIN_DISTANCE, ZOMBIE_SPAWN_MAX_DISTANCE);
            double x = target.getX() + Math.sin(angle) * distance;
            double z = target.getZ() + Math.cos(angle) * distance;
            Zombie zombie = new Zombie("z" + room.nextZombieId(), x, target.getY(), z);
            zombie.move(x, z, angle + Math.PI);
            room.getZombies().add(zombie);
            room.zombieSpawned();
            spawned = true;
        }
        return spawned;
    }

    private void moveZombies(Room room) {
        List<Player> players = room.getPlayers();
        if (players.isEmpty()) return;
        List<Zombie> zombies = room.getZombies();
        double speed = Math.min(4.8, 2 * (1.35 + (room.getRound() - 1) * 0.12));
        double[] xPositions = new double[zombies.size()];
        double[] zPositions = new double[zombies.size()];
        for (int i = 0; i < zombies.size(); i++) {
            xPositions[i] = zombies.get(i).getX();
            zPositions[i] = zombies.get(i).getZ();
        }

        for (int i = 0; i < zombies.size(); i++) {
            Zombie zombie = zombies.get(i);
            Player target = players.get(0);
            double nearestSquared = Double.POSITIVE_INFINITY;
            for (Player candidate : players) {
                double dx = candidate.getX() - xPositions[i];
                double dz = candidate.getZ() - zPositions[i];
                double distanceSquared = dx * dx + dz * dz;
                if (distanceSquared < nearestSquared) {
                    nearestSquared = distanceSquared;
                    target = candidate;
                }
            }
            double dx = target.getX() - xPositions[i];
            double dz = target.getZ() - zPositions[i];
            double distance = Math.hypot(dx, dz);
            if (distance == 0) continue;

            double moveX = dx / distance;
            double moveZ = dz / distance;
            double separationX = 0;
            double separationZ = 0;
            for (int other = 0; other < zombies.size(); other++) {
                if (other == i) continue;
                double awayX = xPositions[i] - xPositions[other];
                double awayZ = zPositions[i] - zPositions[other];
                double otherDistance = Math.hypot(awayX, awayZ);
                if (otherDistance >= ZOMBIE_SEPARATION_DISTANCE) continue;
                if (otherDistance == 0) {
                    awayX = i < other ? -1 : 1;
                    awayZ = 0;
                    otherDistance = 0.001;
                }
                double strength = (ZOMBIE_SEPARATION_DISTANCE - otherDistance)
                        / ZOMBIE_SEPARATION_DISTANCE;
                separationX += awayX / otherDistance * strength;
                separationZ += awayZ / otherDistance * strength;
            }

            moveX += separationX * 2;
            moveZ += separationZ * 2;
            double moveLength = Math.hypot(moveX, moveZ);
            if (moveLength > 0) {
                moveX /= moveLength;
                moveZ /= moveLength;
            } else {
                moveX = dx / distance;
                moveZ = dz / distance;
            }
            double step = Math.min(distance, speed * 0.05);
            zombie.move(
                    xPositions[i] + moveX * step,
                    zPositions[i] + moveZ * step,
                    Math.atan2(moveX, moveZ));
        }
    }

    private boolean touchingPlayer(Room room) {
        for (Zombie zombie : room.getZombies()) {
            for (Player player : room.getPlayers()) {
                if (Math.abs(player.getY() - zombie.getY()) < 2
                        && Math.hypot(player.getX() - zombie.getX(), player.getZ() - zombie.getZ())
                                <= ZOMBIE_TOUCH_DISTANCE) {
                    return true;
                }
            }
        }
        return false;
    }

    private void broadcastHorde(Room room) {
        ObjectNode msg = obj("horde");
        addHordeFields(msg, room);
        broadcast(room, msg);
    }

    private void addHordeFields(ObjectNode msg, Room room) {
        msg.put("round", room.getRound());
        msg.put("kills", room.getKills());
        msg.put("killsThisRound", room.getKillsThisRound());
        msg.put("gameOver", room.isGameOver());
        ArrayNode zombies = msg.putArray("zombies");
        for (Zombie zombie : room.getZombies()) {
            ObjectNode o = zombies.addObject();
            o.put("id", zombie.getId());
            o.put("x", zombie.getX());
            o.put("y", zombie.getY());
            o.put("z", zombie.getZ());
            o.put("ry", zombie.getRy());
            o.put("health", zombie.getHealth());
        }
    }

    private void broadcastLobby(Room room) {
        ObjectNode m = obj("lobby");
        m.put("code", room.getCode());
        m.put("hostId", room.getHostId());
        m.put("status", room.getStatus().name());
        m.put("maxPlayers", Room.MAX_PLAYERS);
        ArrayNode arr = m.putArray("players");
        for (Player p : room.getPlayers()) {
            ObjectNode o = arr.addObject();
            o.put("id", p.getId());
            o.put("name", p.getName());
        }
        broadcast(room, m);
    }

    private void broadcast(Room room, ObjectNode msg) {
        String json = msg.toString();
        for (Player p : room.getPlayers()) p.send(json);
    }

    private ObjectNode obj(String type) {
        ObjectNode n = mapper.createObjectNode();
        n.put("type", type);
        return n;
    }
}
