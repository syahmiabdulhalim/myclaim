package com.example.claim.users;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class UserSeeder implements ApplicationRunner {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        seedIfMissing("claimant-01", "password123", "CLAIMANT", "Ali bin Ahmad");
        seedIfMissing("staff-01", "password123", "STAFF", "Sarah Tan (Claims Officer)");
        seedIfMissing("manager-01", "password123", "MANAGER", "David Lim (Regional Manager)");
    }

    private void seedIfMissing(String username, String rawPassword, String role, String fullName) {
        if (userRepository.findByUsername(username).isEmpty()) {
            AppUser user = new AppUser();
            user.setUsername(username);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setRole(role);
            user.setFullName(fullName);
            user.setEnabled(true);
            userRepository.save(user);
        }
    }
}