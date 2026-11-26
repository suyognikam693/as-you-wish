package com.stumble.race.game;

/**
 * Server-side knowledge of the course. Must match frontend/src/game/course.js (finish platform + spawn layout).
 * Used to validate the finish and to place players on the start platform.
 */
public final class RaceCourse {
    private RaceCourse() {}

    public static final double FINISH_MIN_Z = 114;
    public static final double FINISH_MAX_Z = 124;
    public static final double FINISH_HALF_WIDTH = 7;
    public static final double FINISH_MIN_Y = 1.5; // finish platform top is y=2

    /** Largest believable forward jump between two position updates (anti-teleport sanity check). */
    public static final double MAX_FORWARD_DELTA = 25;

    /** Spawn slot i on the start platform (4 per row). */
    public static double[] spawn(int i) {
        double x = ((i % 4) - 1.5) * 2.4;
        double z = -3 + 2.0 * (i / 4);
        return new double[] {x, 0.05, z};
    }

    public static boolean inFinishZone(double x, double y, double z) {
        return z >= FINISH_MIN_Z && z <= FINISH_MAX_Z && Math.abs(x) <= FINISH_HALF_WIDTH && y >= FINISH_MIN_Y;
    }
}
