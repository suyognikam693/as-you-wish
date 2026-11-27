package com.stumble.race.game;

/** Initial player positions on the ground model. */
public final class OpenWorld {
    private OpenWorld() {}

    /** Spawn players in two rows, four players per row. */
    public static double[] spawn(int i) {
        double x = ((i % 4) - 1.5) * 2.4;
        double z = -3 + 2.0 * (i / 4);
        return new double[] {x, 0.05, z};
    }
}
