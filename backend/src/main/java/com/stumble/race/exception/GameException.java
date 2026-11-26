package com.stumble.race.exception;

/** A user-facing error (bad room code, not the host, ...). Sent to the client as an "error" message. */
public class GameException extends RuntimeException {
    public GameException(String message) {
        super(message);
    }
}
