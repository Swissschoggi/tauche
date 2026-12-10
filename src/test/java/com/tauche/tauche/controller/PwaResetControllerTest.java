package com.tauche.tauche.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

class PwaResetControllerTest {

    @Test
    void resetPageLoadsExternalScript() {
        ResponseEntity<String> response = new PwaResetController().resetPage();

        assertEquals(MediaType.TEXT_HTML, response.getHeaders().getContentType());
        assertTrue(response.getBody().contains("/api/reset.js"));
    }

    @Test
    void resetScriptUnregistersWorkersAndClearsCaches() {
        ResponseEntity<String> response = new PwaResetController().resetScript();

        assertEquals(MediaType.valueOf("text/javascript"), response.getHeaders().getContentType());
        String body = response.getBody();
        assertTrue(body.contains("getRegistrations"));
        assertTrue(body.contains("unregister"));
        assertTrue(body.contains("caches.keys"));
        assertTrue(body.contains("location.replace"));
    }
}
