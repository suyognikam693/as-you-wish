package com.stumble.race;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RaceApplication {
    public static void main(String[] args) {
        SpringApplication.run(RaceApplication.class, args);
    }
}
