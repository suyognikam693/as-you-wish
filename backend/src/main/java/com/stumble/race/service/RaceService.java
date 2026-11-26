package com.stumble.race.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.stumble.race.exception.GameException;
import com.stumble.race.game.RaceCourse;
import com.stumble.race.model.Player;
import com.stumble.race.model.Room;
import com.stumble.race.model.RoomStatus;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.WebSocketSession;

/**
 * Room + race state machine: LOBBY -> COUNTDOWN -> RACING -> FINISHED -> LOBBY.
 * The server owns the state machine, the start time and the finish decision.
 */
@Service
public class RaceService {
    private static final Logger log = LoggerFactory.getLogger(RaceService.class);
    private static final long COUNTDOWN_MS = 3000;
    private static final long MAX_RACE_MS = 5 * 60 * 1000;

    private final RoomService roomService;
    private final ObjectMapper mapper = new ObjectMapper();

    public RaceService(RoomService roomService) {
        this.roomService = roomService;
    }

    // ---------------------------------------------------------------- lobby

    public Player join(WebSocketSession session, String code, String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.isEmpty()) throw new GameException("Please enter a username");
        if (name.length() > 16) name = name.substring(0, 16);

        Room room = roomService.find(code).orElseThrow(() -> new GameException("Room not found"));
        synchronized (room) {
            if (room.getStatus() != RoomStatus.LOBBY) throw new GameException("That race has already started");
            if (room.size() >= Room.MAX_PLAYERS) throw new GameException("Room is full");

            Player p = new Player(UUID.randomUUID().toString().substring(0, 8), name, session);
            room.addPlayer(p);

            ObjectNode joined = obj("joined");
            joined.put("id", p.getId());
            joined.put("code", room.getCode());
            joined.put("serverTime", System.currentTimeMillis());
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

    // ----------------------------------------------------------------- race

    public void start(Player p) {
        Room room = p.getRoom();
        synchronized (room) {
            if (!p.getId().equals(room.getHostId())) throw new GameException("Only the host can start the game");
            if (room.getStatus() != RoomStatus.LOBBY) throw new GameException("The race has already started");

            long now = System.currentTimeMillis();
            ObjectNode msg = obj("countdown");
            ArrayNode arr = msg.putArray("players");
            int i = 0;
            for (Player pl : room.getPlayers()) {
                double[] spawn = RaceCourse.spawn(i++);
                pl.resetForRace(spawn);
                ObjectNode o = arr.addObject();
                o.put("id", pl.getId());
                o.put("name", pl.getName());
                ArrayNode s = o.putArray("spawn");
                s.add(spawn[0]).add(spawn[1]).add(spawn[2]);
            }
            room.setStatus(RoomStatus.COUNTDOWN);
            room.setStartAt(now + COUNTDOWN_MS);
            msg.put("startAt", room.getStartAt());
            msg.put("serverTime", now);
            broadcast(room, msg);
        }
    }

    /** Client-reported position. Accepted only while racing; the finish line is detected here, on the server. */
    public void move(Player p, JsonNode m) {
        Room room = p.getRoom();
        synchronized (room) {
            if (room.getStatus() != RoomStatus.RACING || p.isFinished()) return;

            double x = m.path("x").asDouble(Double.NaN);
            double y = m.path("y").asDouble(Double.NaN);
            double z = m.path("z").asDouble(Double.NaN);
            double ry = m.path("ry").asDouble(0);
            if (!Double.isFinite(x) || !Double.isFinite(y) || !Double.isFinite(z) || !Double.isFinite(ry)) return;
            if (Math.abs(x) > 200 || z < -30 || z > 200 || y < -80 || y > 80) return;

            // Reject forward teleports (respawns only ever move players backwards).
            double dz = z - p.getZ();
            if (dz > 0 && Math.hypot(x - p.getX(), dz) > RaceCourse.MAX_FORWARD_DELTA) return;

            p.setPosition(x, y, z, ry, m.path("j").asBoolean(false));

            if (RaceCourse.inFinishZone(x, y, z)) {
                p.markFinished((System.currentTimeMillis() - room.getStartAt()) / 1000.0);
                endRace(room, p);
            }
        }
    }

    public void reset(Player p) {
        Room room = p.getRoom();
        synchronized (room) {
            if (!p.getId().equals(room.getHostId())) throw new GameException("Only the host can return to the lobby");
            if (room.getStatus() != RoomStatus.FINISHED) return;
            room.setStatus(RoomStatus.LOBBY);
            broadcastLobby(room);
        }
    }

    private void endRace(Room room, Player winner) {
        room.setStatus(RoomStatus.FINISHED);
        List<Player> ranked = room.getPlayers();
        ranked.sort((a, b) -> {
            if (a.isFinished() && b.isFinished()) return Double.compare(a.getFinishTime(), b.getFinishTime());
            if (a.isFinished()) return -1;
            if (b.isFinished()) return 1;
            return Double.compare(b.getZ(), a.getZ()); // furthest along first
        });

        ObjectNode msg = obj("raceEnd");
        if (winner != null) {
            msg.put("winnerId", winner.getId());
            msg.put("winnerName", winner.getName());
            msg.put("time", winner.getFinishTime());
        } else {
            msg.putNull("winnerId");
            msg.putNull("winnerName");
        }
        ArrayNode results = msg.putArray("results");
        int rank = 1;
        for (Player pl : ranked) {
            ObjectNode o = results.addObject();
            o.put("id", pl.getId());
            o.put("name", pl.getName());
            o.put("rank", rank++);
            o.put("finished", pl.isFinished());
            if (pl.isFinished()) o.put("time", pl.getFinishTime()); else o.putNull("time");
        }
        broadcast(room, msg);
    }

    // ----------------------------------------------------------------- tick

    /** 20 Hz: starts races when the countdown ends and relays all positions to everybody in the room. */
    @Scheduled(fixedRate = 50)
    public void tick() {
        for (Room room : roomService.all()) {
            try {
                synchronized (room) {
                    long now = System.currentTimeMillis();
                    RoomStatus status = room.getStatus();
                    if (status == RoomStatus.COUNTDOWN && now >= room.getStartAt()) {
                        room.setStatus(RoomStatus.RACING);
                        ObjectNode go = obj("go");
                        go.put("serverTime", now);
                        broadcast(room, go);
                    } else if (status == RoomStatus.RACING) {
                        if (now - room.getStartAt() > MAX_RACE_MS) {
                            endRace(room, null);
                        } else {
                            broadcastState(room, now);
                        }
                    }
                }
            } catch (RuntimeException e) {
                log.warn("tick failed for room {}", room.getCode(), e);
            }
        }
    }

    // -------------------------------------------------------------- helpers

    private void broadcastState(Room room, long now) {
        ObjectNode msg = obj("state");
        msg.put("serverTime", now);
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
        broadcast(room, msg);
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
