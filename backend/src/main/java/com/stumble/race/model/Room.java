package com.stumble.race.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** A race room. All methods are synchronized on the room, so callers can also lock it for compound actions. */
public class Room {
    public static final int MAX_PLAYERS = 8;

    private final String code;
    private final long createdAt = System.currentTimeMillis();
    private final Map<String, Player> players = new LinkedHashMap<>();
    private String hostId;
    private RoomStatus status = RoomStatus.LOBBY;
    private long startAt;

    public Room(String code) { this.code = code; }

    public String getCode() { return code; }
    public long getCreatedAt() { return createdAt; }

    public synchronized boolean addPlayer(Player p) {
        if (players.size() >= MAX_PLAYERS) return false;
        players.put(p.getId(), p);
        p.setRoom(this);
        if (hostId == null) hostId = p.getId();
        return true;
    }

    public synchronized void removePlayer(String id) {
        players.remove(id);
        if (id.equals(hostId)) {
            hostId = players.isEmpty() ? null : players.keySet().iterator().next();
        }
    }

    public synchronized List<Player> getPlayers() { return new ArrayList<>(players.values()); }
    public synchronized int size() { return players.size(); }
    public synchronized boolean isEmpty() { return players.isEmpty(); }
    public synchronized String getHostId() { return hostId; }
    public synchronized RoomStatus getStatus() { return status; }
    public synchronized void setStatus(RoomStatus status) { this.status = status; }
    public synchronized long getStartAt() { return startAt; }
    public synchronized void setStartAt(long startAt) { this.startAt = startAt; }
}
