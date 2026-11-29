package com.tauche.tauche.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tauche.tauche.dto.ApiKeyCreateRequest;
import com.tauche.tauche.dto.ApiKeyCreateResponse;
import com.tauche.tauche.dto.ApiKeyDTO;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.service.ApiKeyService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/api-keys")
@RequiredArgsConstructor
public class ApiKeyController {

    private final ApiKeyService apiKeyService;

    @PostMapping
    public ResponseEntity<ApiKeyCreateResponse> generateKey(
            @AuthenticationPrincipal Diver diver,
            @RequestBody ApiKeyCreateRequest request) {
        ApiKeyCreateResponse response = apiKeyService.generateApiKey(diver, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<ApiKeyDTO>> listKeys(@AuthenticationPrincipal Diver diver) {
        return ResponseEntity.ok(apiKeyService.listApiKeys(diver));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> revokeKey(
            @PathVariable Long id,
            @AuthenticationPrincipal Diver diver) {
        apiKeyService.revokeApiKey(id, diver);
        return ResponseEntity.noContent().build();
    }
}
