package com.tauche.tauche.controller;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes the running backend build so the frontend can detect a server that
 * was updated while the browser still has a cached app shell. All values come
 * from build/runtime env (see Dockerfile build args) with safe fallbacks.
 */
@RestController
public class VersionController {

    @Value("${APP_VERSION:}")
    private String appVersion;

    // Coolify injects SOURCE_COMMIT into the running container by default.
    @Value("${SOURCE_COMMIT:}")
    private String sourceCommit;

    @Value("${GIT_COMMIT:}")
    private String gitCommit;

    @Value("${BUILD_TIME:}")
    private String buildTime;

    @GetMapping("/api/version")
    public Map<String, String> getVersion() {
        Map<String, String> info = new LinkedHashMap<>();
        info.put("version", firstNonBlank(appVersion, implementationVersion(), "dev"));
        info.put("commit", firstNonBlank(sourceCommit, gitCommit, "unknown"));
        info.put("buildTime", firstNonBlank(buildTime, "unknown"));
        return info;
    }

    private String implementationVersion() {
        Package pkg = getClass().getPackage();
        return pkg != null ? pkg.getImplementationVersion() : null;
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return "";
    }
}
