package com.stumble.race.model;

import java.io.IOException;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/** A connected player. Position fields are the last position reported by the client. */
public class Player {
    private final String id;
    private final String name;
    private final WebSocketSession session;
    private volatile Room room;
    private volatile double x, y, z, ry;
    private volatile boolean jumping;
    private volatile boolean finished;
    private volatile double finishTime;

    public Player(String id, String name, WebSocketSession session) {
        this.id = id;
        this.name = name;
        this.session = session;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public Room getRoom() { return room; }
    public void setRoom(Room room) { this.room = room; }
    public double getX() { return x; }
    public double getY() { return y; }
    public double getZ() { return z; }
    public double getRy() { return ry; }
    public boolean isJumping() { return jumping; }
    public boolean isFinished() { return finished; }
    public double getFinishTime() { return finishTime; }

    public void setPosition(double x, double y, double z, double ry, boolean jumping) {
        this.x = x; this.y = y; this.z = z; this.ry = ry; this.jumping = jumping;
    }

    public void markFinished(double seconds) {
        this.finished = true;
        this.finishTime = seconds;
    }

    public void resetForRace(double[] spawn) {
        setPosition(spawn[0], spawn[1], spawn[2], 0, false);
        this.finished = false;
        this.finishTime = 0;
    }

    /** Thread-safe send (the tick thread and the WebSocket threads can both write). */
    public void send(String json) {
        synchronized (session) {
            if (!session.isOpen()) return;
            try {
                session.sendMessage(new TextMessage(json));
            } catch (IOException | IllegalStateException e) {
                // Player is disconnecting; cleanup happens in afterConnectionClosed.
            }
        }
    }
}
