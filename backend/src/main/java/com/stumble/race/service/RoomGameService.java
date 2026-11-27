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
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.WebSocketSession;

/**
 * Room lifecycle and player position relay for open-world exploration.
 */
@Service
public class RoomGameService {
    private static final Logger log = LoggerFactory.getLogger(RoomGameService.class);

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
            room.setStatus(RoomStatus.EXPLORING);
            broadcast(room, msg);
        }
    }

    /** Client-reported position, relayed to the other players in the room. */
    public void move(Player p, JsonNode m) {
        Room room = p.getRoom();
        synchronized (room) {
            if (room.getStatus() != RoomStatus.EXPLORING) return;

            double x = m.path("x").asDouble(Double.NaN);
            double y = m.path("y").asDouble(Double.NaN);
            double z = m.path("z").asDouble(Double.NaN);
            double ry = m.path("ry").asDouble(0);
            if (!Double.isFinite(x) || !Double.isFinite(y) || !Double.isFinite(z) || !Double.isFinite(ry)) return;
            if (Math.abs(x) > 200 || Math.abs(z) > 200 || y < -80 || y > 80) return;

            p.setPosition(x, y, z, ry, m.path("j").asBoolean(false));
        }
    }

    // ----------------------------------------------------------------- tick

    /** 20 Hz position relay for players exploring. */
    @Scheduled(fixedRate = 50)
    public void tick() {
        for (Room room : roomService.all()) {
            try {
                synchronized (room) {
                    if (room.getStatus() == RoomStatus.EXPLORING) broadcastState(room);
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
