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
        seedIfMissing("claimant-01", "password123", "CLAIMANT", "Ali bin Ahmad", "claimant-01@example.test");
        seedIfMissing("staff-01", "password123", "STAFF", "Sarah Tan (Claims Officer)", "staff-01@example.test");
        seedIfMissing("manager-01", "password123", "MANAGER", "David Lim (Regional Manager)", "manager-01@example.test");
    }

    private void seedIfMissing(String username, String rawPassword, String role, String fullName, String email) {
        // Demo accounts made before e-mail existed get an address (example.test never delivers anywhere real).
        userRepository.findByUsername(username).filter(u -> u.getEmail() == null).ifPresent(u -> {
            u.setEmail(email);
            userRepository.save(u);
        });
        if (userRepository.findByUsername(username).isEmpty()) {
            AppUser user = new AppUser();
            user.setUsername(username);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setRole(role);
            user.setFullName(fullName);
            user.setEmail(email);
            user.setEnabled(true);
            userRepository.save(user);
        }
    }
}