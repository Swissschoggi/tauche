package com.tauche.tauche.dto;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApiKeyDTO {

    private Long id;
    private String name;
    private LocalDateTime createdAt;
    private LocalDateTime lastUsedAt;
    private LocalDateTime expiresAt;

    @JsonProperty("isActive")
    private boolean isActive;

    public static ApiKeyDTO fromEntity(com.tauche.tauche.model.ApiKey apiKey) {
        return ApiKeyDTO.builder()
                .id(apiKey.getId())
                .name(apiKey.getName())
                .createdAt(apiKey.getCreatedAt())
                .lastUsedAt(apiKey.getLastUsedAt())
                .expiresAt(apiKey.getExpiresAt())
                .isActive(apiKey.isActive())
                .build();
    }
}
