package com.tauche.tauche.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class VersionControllerTest {

    @Test
    void returnsConfiguredBuildMetadata() {
        VersionController controller = new VersionController();
        ReflectionTestUtils.setField(controller, "appVersion", "1.2.3");
        ReflectionTestUtils.setField(controller, "gitCommit", "abc1234");
        ReflectionTestUtils.setField(controller, "buildTime", "2026-01-01T00:00:00Z");

        Map<String, String> info = controller.getVersion();

        assertEquals("1.2.3", info.get("version"));
        assertEquals("abc1234", info.get("commit"));
        assertEquals("2026-01-01T00:00:00Z", info.get("buildTime"));
    }

    @Test
    void prefersCoolifySourceCommit() {
        VersionController controller = new VersionController();
        ReflectionTestUtils.setField(controller, "sourceCommit", "coolify123");
        ReflectionTestUtils.setField(controller, "gitCommit", "manual123");

        Map<String, String> info = controller.getVersion();

        assertEquals("coolify123", info.get("commit"));
    }

    @Test
    void fallsBackWhenMetadataIsMissing() {
        VersionController controller = new VersionController();

        Map<String, String> info = controller.getVersion();

        assertNotNull(info.get("version"));
        assertEquals("unknown", info.get("commit"));
        assertEquals("unknown", info.get("buildTime"));
    }
}
