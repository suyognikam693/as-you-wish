package com.stumble.race.model;

/** Server-authoritative zombie state shared by everyone in a room. */
public class Zombie {
    private final String id;
    private double x;
    private final double y;
    private double z;
    private double ry;
    private int health = 2;

    public Zombie(String id, double x, double y, double z) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.z = z;
    }

    public String getId() { return id; }
    public double getX() { return x; }
    public double getY() { return y; }
    public double getZ() { return z; }
    public double getRy() { return ry; }
    public int getHealth() { return health; }

    public void move(double x, double z, double ry) {
        this.x = x;
        this.z = z;
        this.ry = ry;
    }

    public int takeDamage() { return --health; }
}
