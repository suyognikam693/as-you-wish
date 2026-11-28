package com.stumble.race.ws;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.stumble.race.exception.GameException;
import com.stumble.race.model.Player;
import com.stumble.race.service.RoomGameService;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Client -> server messages: join {code,name} | start | move {x,y,z,ry,j} | shoot {yaw}
 * Server -> client messages: joined, lobby, explore, state, horde, shot, error (see README).
 */
@Component
public class GameWebSocketHandler extends TextWebSocketHandler {
    private final RoomGameService roomGame;
    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, Player> bySession = new ConcurrentHashMap<>();

    public GameWebSocketHandler(RoomGameService roomGame) {
        this.roomGame = roomGame;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        try {
            JsonNode msg = mapper.readTree(message.getPayload());
            String type = msg.path("type").asText("");
            Player player = bySession.get(session.getId());

            if ("join".equals(type)) {
                if (player != null) throw new GameException("You are already in a room");
                Player joined = roomGame.join(session, msg.path("code").asText(""), msg.path("name").asText(""));
                bySession.put(session.getId(), joined);
                return;
            }
            if (player == null) throw new GameException("Join a room first");

            switch (type) {
                case "move" -> roomGame.move(player, msg);
                case "shoot" -> roomGame.shoot(player, msg);
                case "start" -> roomGame.start(player);
                default -> { /* ignore unknown messages */ }
            }
        } catch (GameException e) {
            sendError(session, e.getMessage());
        } catch (JsonProcessingException e) {
            sendError(session, "Invalid message");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Player player = bySession.remove(session.getId());
        if (player != null) roomGame.leave(player);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws IOException {
        if (session.isOpen()) session.close(CloseStatus.SERVER_ERROR);
    }

    private void sendError(WebSocketSession session, String message) {
        ObjectNode n = mapper.createObjectNode();
        n.put("type", "error");
        n.put("message", message);
        synchronized (session) {
            try {
                if (session.isOpen()) session.sendMessage(new TextMessage(n.toString()));
            } catch (IOException | IllegalStateException ignored) {
                // connection is going away
            }
        }
    }
}
