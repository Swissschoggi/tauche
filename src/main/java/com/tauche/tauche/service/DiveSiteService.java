package com.tauche.tauche.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tauche.tauche.dto.DiveSiteDTO;
import com.tauche.tauche.dto.DiveSiteDiveDTO;
import com.tauche.tauche.dto.DiveSiteMonthDTO;
import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.DiveSite;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.DiveLogRepository;
import com.tauche.tauche.repository.DiveSiteRepository;

import lombok.RequiredArgsConstructor;

/**
 * Dive sites are derived from logged dives rather than re-entered. New dives
 * get a real foreign key at save time; existing text-based locations are
 * linked lazily ("backfill") the first time a diver asks for their sites.
 *
 * Grouping key: the normalised location string (trimmed, lower-cased,
 * whitespace collapsed). This is deliberately conservative and deterministic;
 * it avoids fuzzy matching that could merge genuinely different sites.
 */
@Service
@RequiredArgsConstructor
public class DiveSiteService {

    private static final int NAME_MAX = 200;

    private final DiveSiteRepository diveSiteRepository;
    private final DiveLogRepository diveLogRepository;

    @Transactional
    public List<DiveSiteDTO> getSitesForDiver(Diver diver) {
        backfillForDiver(diver);

        List<DiveSite> sites = diveSiteRepository.findByDiverOrderByNameAsc(diver);
        List<DiveLog> dives = diveLogRepository.findByDiverId(diver.getId());

        Map<Long, List<DiveLog>> divesBySite = dives.stream()
                .filter(d -> d.getSite() != null && d.getSite().getId() != null)
                .collect(Collectors.groupingBy(d -> d.getSite().getId()));

        return sites.stream()
                .map(site -> toDto(site, divesBySite.getOrDefault(site.getId(), List.of()), false))
                .filter(dto -> dto.getDiveCount() > 0)
                .sorted(Comparator
                        .comparing(DiveSiteDTO::getLastDiveDate, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(DiveSiteDTO::getName, Comparator.nullsLast(String::compareToIgnoreCase)))
                .toList();
    }

    @Transactional
    public Optional<DiveSiteDTO> getSiteDetail(Diver diver, Long siteId) {
        backfillForDiver(diver);
        return diveSiteRepository.findById(siteId)
                .filter(site -> site.getDiver() != null && site.getDiver().getId().equals(diver.getId()))
                .map(site -> {
                    List<DiveLog> dives = diveLogRepository.findBySiteId(site.getId());
                    return toDto(site, dives, true);
                });
    }

    /**
     * Ensures every dive row without a site is linked to one, creating site
     * records from the existing location text as needed.
     */
    @Transactional
    public void backfillForDiver(Diver diver) {
        List<DiveLog> unassigned = diveLogRepository.findByDiverIdAndSiteIsNull(diver.getId());
        if (unassigned.isEmpty()) {
            return;
        }
        for (DiveLog dive : unassigned) {
            resolveOrCreate(diver, dive);
            diveLogRepository.save(dive);
        }
    }

    /**
     * Finds or creates the site matching the dive's location and links the
     * dive to it. Called on dive create/update so the FK grows going forward.
     */
    @Transactional
    public DiveSite resolveOrCreate(Diver diver, DiveLog dive) {
        String key = normalize(dive.getLocation());
        if (diver == null || key.isEmpty()) {
            dive.setSite(null);
            return null;
        }

        DiveSite site = diveSiteRepository.findByDiverAndNormalizedName(diver, key)
                .orElseGet(() -> {
                    DiveSite created = new DiveSite();
                    created.setDiver(diver);
                    created.setNormalizedName(key);
                    created.setCreatedAt(LocalDate.now());
                    return created;
                });

        // Prefer an explicit dive-site name over a location-derived label, and
        // never downgrade an existing explicit name when a later dive omits it.
        boolean hasExplicitName = dive.getDiveSite() != null && !dive.getDiveSite().isBlank();
        if (site.getName() == null || site.getName().isBlank() || hasExplicitName) {
            site.setName(displayName(dive));
        }
        site.setRegion(truncate(dive.getLocation(), 255));
        if (dive.getLatitude() != null && dive.getLongitude() != null) {
            site.setLatitude(dive.getLatitude());
            site.setLongitude(dive.getLongitude());
        }
        site.setUpdatedAt(LocalDate.now());

        DiveSite saved = diveSiteRepository.save(site);
        dive.setSite(saved);
        return saved;
    }

    private DiveSiteDTO toDto(DiveSite site, List<DiveLog> dives, boolean includeDives) {
        List<DiveLog> safeDives = dives != null ? dives : List.of();

        DiveSiteDTO.DiveSiteDTOBuilder builder = DiveSiteDTO.builder()
                .id(site.getId())
                .name(site.getName())
                .region(site.getRegion())
                .latitude(site.getLatitude())
                .longitude(site.getLongitude())
                .diveCount(safeDives.size())
                .totalBottomMinutes(safeDives.stream()
                        .map(DiveLog::getDurationMinutes)
                        .filter(Objects::nonNull)
                        .mapToInt(Integer::intValue)
                        .sum());

        if (!safeDives.isEmpty()) {
            List<Double> depths = safeDives.stream()
                    .map(DiveLog::getDepthMeters)
                    .filter(Objects::nonNull)
                    .toList();
            if (!depths.isEmpty()) {
                double avg = depths.stream().mapToDouble(Double::doubleValue).average().orElse(0);
                builder.avgDepthMeters(round(avg));
                builder.minDepthMeters(round(depths.stream().mapToDouble(Double::doubleValue).min().orElse(0)));
                builder.maxDepthMeters(round(depths.stream().mapToDouble(Double::doubleValue).max().orElse(0)));
            }

            List<Double> temps = safeDives.stream()
                    .map(DiveLog::getWaterTemperatureCelsius)
                    .filter(Objects::nonNull)
                    .toList();
            if (!temps.isEmpty()) {
                builder.avgTempCelsius(round(temps.stream().mapToDouble(Double::doubleValue).average().orElse(0)));
            }

            List<LocalDate> dates = safeDives.stream()
                    .map(DiveLog::getDate)
                    .filter(Objects::nonNull)
                    .sorted()
                    .toList();
            if (!dates.isEmpty()) {
                builder.firstDiveDate(dates.get(0));
                builder.lastDiveDate(dates.get(dates.size() - 1));
            }

            if (site.getLatitude() == null || site.getLongitude() == null) {
                safeDives.stream()
                        .filter(d -> d.getLatitude() != null && d.getLongitude() != null)
                        .findFirst()
                        .ifPresent(d -> {
                            builder.latitude(d.getLatitude());
                            builder.longitude(d.getLongitude());
                        });
            }

            builder.byMonth(buildMonthBreakdown(safeDives));

            if (includeDives) {
                builder.dives(safeDives.stream()
                        .sorted(Comparator.comparing(DiveLog::getDate, Comparator.nullsLast(Comparator.reverseOrder()))
                                .thenComparing(DiveLog::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                        .map(DiveSiteDiveDTO::fromEntity)
                        .toList());
            }
        } else {
            builder.byMonth(new ArrayList<>());
        }

        return builder.build();
    }

    private List<DiveSiteMonthDTO> buildMonthBreakdown(List<DiveLog> dives) {
        TreeMap<YearMonth, List<DiveLog>> grouped = new TreeMap<>();
        for (DiveLog dive : dives) {
            if (dive.getDate() == null) {
                continue;
            }
            grouped.computeIfAbsent(YearMonth.from(dive.getDate()), k -> new ArrayList<>()).add(dive);
        }

        List<DiveSiteMonthDTO> months = new ArrayList<>();
        for (Map.Entry<YearMonth, List<DiveLog>> entry : grouped.entrySet()) {
            List<DiveLog> monthDives = entry.getValue();
            List<Double> depths = monthDives.stream()
                    .map(DiveLog::getDepthMeters)
                    .filter(Objects::nonNull)
                    .toList();
            List<Double> temps = monthDives.stream()
                    .map(DiveLog::getWaterTemperatureCelsius)
                    .filter(Objects::nonNull)
                    .toList();
            months.add(DiveSiteMonthDTO.builder()
                    .month(entry.getKey().toString())
                    .diveCount(monthDives.size())
                    .avgDepthMeters(depths.isEmpty() ? null : round(depths.stream().mapToDouble(Double::doubleValue).average().orElse(0)))
                    .avgTempCelsius(temps.isEmpty() ? null : round(temps.stream().mapToDouble(Double::doubleValue).average().orElse(0)))
                    .build());
        }
        return months;
    }

    private String displayName(DiveLog dive) {
        if (dive.getDiveSite() != null && !dive.getDiveSite().isBlank()) {
            return truncate(dive.getDiveSite().trim(), NAME_MAX);
        }
        String location = dive.getLocation() != null ? dive.getLocation() : "";
        String first = location.contains(",") ? location.substring(0, location.indexOf(',')).trim() : location.trim();
        return truncate(first.isEmpty() ? location.trim() : first, NAME_MAX);
    }

    private String normalize(String value) {
        if (value == null) {
            return "";
        }
        String normalized = value.trim().toLowerCase().replaceAll("\\s+", " ");
        return truncate(normalized, NAME_MAX);
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() > max ? value.substring(0, max) : value;
    }

    private Double round(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
