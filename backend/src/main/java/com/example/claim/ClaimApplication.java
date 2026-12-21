package com.example.claim;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Async keeps e-mail off the request thread. Scheduling is in SchedulingConfig.
@org.springframework.scheduling.annotation.EnableAsync
@SpringBootApplication
public class ClaimApplication {

	public static void main(String[] args) {
		SpringApplication.run(ClaimApplication.class, args);
	}

}
