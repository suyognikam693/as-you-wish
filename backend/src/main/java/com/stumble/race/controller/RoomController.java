package com.stumble.race.controller;

import com.stumble.race.model.Room;
import com.stumble.race.model.RoomStatus;
import com.stumble.race.service.RoomService;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {
    private final RoomService rooms;

    public RoomController(RoomService rooms) {
        this.rooms = rooms;
    }

    @PostMapping
    public Map<String, Object> create() {
        Room room = rooms.createRoom();
        return Map.of("code", room.getCode(), "maxPlayers", Room.MAX_PLAYERS);
    }

    /** Lets the client show a friendly error before opening the WebSocket. */
    @GetMapping("/{code}")
    public ResponseEntity<Map<String, Object>> info(@PathVariable String code) {
        Optional<Room> found = rooms.find(code);
        if (found.isEmpty()) return ResponseEntity.status(404).body(Map.of("error", "Room not found. Check the code and try again."));
        Room room = found.get();
        synchronized (room) {
            if (room.getStatus() != RoomStatus.LOBBY) {
                return ResponseEntity.status(409).body(Map.of("error", "That race has already started. Wait for the next one."));
            }
            if (room.size() >= Room.MAX_PLAYERS) {
                return ResponseEntity.status(409).body(Map.of("error", "That room is full."));
            }
            return ResponseEntity.ok(Map.of("code", room.getCode(), "players", room.size(), "maxPlayers", Room.MAX_PLAYERS));
        }
    }
}
