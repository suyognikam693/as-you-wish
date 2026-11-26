package com.stumble.race.service;

import com.stumble.race.model.Room;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/** In-memory room registry. */
@Service
public class RoomService {
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    public Room createRoom() {
        while (true) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 5; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            Room room = new Room(sb.toString());
            if (rooms.putIfAbsent(room.getCode(), room) == null) return room;
        }
    }

    public Optional<Room> find(String code) {
        if (code == null) return Optional.empty();
        return Optional.ofNullable(rooms.get(code.trim().toUpperCase()));
    }

    public void remove(Room room) { rooms.remove(room.getCode()); }

    public List<Room> all() { return new ArrayList<>(rooms.values()); }

    /** Drop rooms that were created over REST but never joined. */
    @Scheduled(fixedDelay = 30_000)
    public void sweepAbandonedRooms() {
        long now = System.currentTimeMillis();
        rooms.values().removeIf(r -> r.isEmpty() && now - r.getCreatedAt() > 60_000);
    }
}
