package com.stumble.race.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** A multiplayer room. All methods are synchronized on the room for compound actions. */
public class Room {
    public static final int MAX_PLAYERS = 8;

    private final String code;
    private final long createdAt = System.currentTimeMillis();
    private final Map<String, Player> players = new LinkedHashMap<>();
    private final List<Zombie> zombies = new ArrayList<>();
    private String hostId;
    private RoomStatus status = RoomStatus.LOBBY;
    private int round = 1;
    private int kills;
    private int killsThisRound;
    private int spawnedThisRound;
    private long nextZombieId = 1;
    private boolean gameOver;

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
    public synchronized List<Zombie> getZombies() { return zombies; }
    public synchronized int getRound() { return round; }
    public synchronized int getKills() { return kills; }
    public synchronized int getKillsThisRound() { return killsThisRound; }
    public synchronized int getSpawnedThisRound() { return spawnedThisRound; }
    public synchronized long nextZombieId() { return nextZombieId++; }
    public synchronized boolean isGameOver() { return gameOver; }

    public synchronized void resetHorde() {
        zombies.clear();
        round = 1;
        kills = 0;
        killsThisRound = 0;
        spawnedThisRound = 0;
        nextZombieId = 1;
        gameOver = false;
    }

    public synchronized void zombieSpawned() { spawnedThisRound++; }

    public synchronized void zombieKilled() {
        kills++;
        killsThisRound++;
        if (killsThisRound == 10) {
            round++;
            killsThisRound = 0;
            spawnedThisRound = 0;
            zombies.clear();
        }
    }

    public synchronized void setGameOver() { gameOver = true; }
}
