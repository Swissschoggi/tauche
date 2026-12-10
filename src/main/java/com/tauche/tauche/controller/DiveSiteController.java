package com.tauche.tauche.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tauche.tauche.dto.DiveSiteDTO;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.DiverRepository;
import com.tauche.tauche.service.DiveSiteService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/sites")
@RequiredArgsConstructor
public class DiveSiteController {

    private final DiveSiteService diveSiteService;
    private final DiverRepository diverRepository;

    @GetMapping
    public ResponseEntity<List<DiveSiteDTO>> getSites(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Diver diver = diverRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Authenticated diver profile missing"));
        return ResponseEntity.ok(diveSiteService.getSitesForDiver(diver));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DiveSiteDTO> getSite(@PathVariable Long id, Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Diver diver = diverRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Authenticated diver profile missing"));
        return diveSiteService.getSiteDetail(diver, id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
