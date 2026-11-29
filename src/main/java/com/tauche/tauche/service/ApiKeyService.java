package com.tauche.tauche.service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tauche.tauche.dto.ApiKeyCreateRequest;
import com.tauche.tauche.dto.ApiKeyCreateResponse;
import com.tauche.tauche.dto.ApiKeyDTO;
import com.tauche.tauche.model.ApiKey;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.ApiKeyRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class ApiKeyService {

    private static final String KEY_PREFIX = "tc_";
    private static final int KEY_BYTE_LENGTH = 36;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final ApiKeyRepository apiKeyRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${API_KEY_EXPIRY_DAYS:365}")
    private long apiKeyExpiryDays;

    @Transactional
    public ApiKeyCreateResponse generateApiKey(Diver diver, ApiKeyCreateRequest request) {
        byte[] keyBytes = new byte[KEY_BYTE_LENGTH];
        SECURE_RANDOM.nextBytes(keyBytes);
        String plainKey = KEY_PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(keyBytes);
        String keyHash = passwordEncoder.encode(plainKey);

        ApiKey apiKey = ApiKey.builder()
                .diver(diver)
                .keyHash(keyHash)
                .name(request.getName() != null ? request.getName() : "Unnamed Key")
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusDays(apiKeyExpiryDays))
                .isActive(true)
                .build();

        ApiKey saved = apiKeyRepository.save(apiKey);
        log.info("Generated API key '{}' for diver {}", saved.getName(), diver.getId());

        return ApiKeyCreateResponse.builder()
                .key(plainKey)
                .apiKey(ApiKeyDTO.fromEntity(saved))
                .build();
    }

    @Transactional(readOnly = true)
    public List<ApiKeyDTO> listApiKeys(Diver diver) {
        return apiKeyRepository.findByDiverId(diver.getId()).stream()
                .map(ApiKeyDTO::fromEntity)
                .toList();
    }

    @Transactional
    public void revokeApiKey(Long keyId, Diver diver) {
        ApiKey apiKey = apiKeyRepository.findById(keyId)
                .orElseThrow(() -> new RuntimeException("API key not found"));

        if (!apiKey.getDiver().getId().equals(diver.getId())) {
            throw new RuntimeException("Not authorized to revoke this API key");
        }

        apiKey.setActive(false);
        apiKeyRepository.save(apiKey);
        log.info("Revoked API key '{}' for diver {}", apiKey.getName(), diver.getId());
    }

    @Transactional
    public Optional<Diver> validateApiKey(String plainKey) {
        if (plainKey == null || !plainKey.startsWith(KEY_PREFIX)) {
            return Optional.empty();
        }

        List<ApiKey> allKeys = apiKeyRepository.findAll();
        for (ApiKey apiKey : allKeys) {
            if (apiKey.isActive() && passwordEncoder.matches(plainKey, apiKey.getKeyHash())) {
                if (apiKey.getExpiresAt().isBefore(LocalDateTime.now())) {
                    return Optional.empty();
                }
                apiKey.setLastUsedAt(LocalDateTime.now());
                apiKeyRepository.save(apiKey);
                return Optional.of(apiKey.getDiver());
            }
        }
        return Optional.empty();
    }
}
