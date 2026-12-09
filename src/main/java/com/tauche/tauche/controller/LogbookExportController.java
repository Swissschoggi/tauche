package com.tauche.tauche.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.DiverRepository;
import com.tauche.tauche.service.DiveLogService;
import com.tauche.tauche.service.LogbookExportService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/logbook")
@RequiredArgsConstructor
public class LogbookExportController {

    private final DiveLogService diveLogService;
    private final DiverRepository diverRepository;
    private final LogbookExportService logbookExportService;

    @GetMapping("/export")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> exportLogbook(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "metric") String units,
            Authentication authentication
    ) {
        if (authentication == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (from != null && to != null && from.isAfter(to)) {
            return ResponseEntity.badRequest().build();
        }

        Diver diver = diverRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Authenticated diver profile missing"));

        List<DiveLog> dives = diveLogService.getByDiverId(diver.getId());
        boolean metric = !"imperial".equalsIgnoreCase(units);
        byte[] pdf = logbookExportService.generate(diver, dives, from, to, metric);

        String filename = "tauche-logbook-" + LocalDate.now() + ".pdf";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }
}
