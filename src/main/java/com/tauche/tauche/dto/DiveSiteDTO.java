package com.tauche.tauche.dto;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DiveSiteDTO {
    private Long id;
    private String name;
    private String region;
    private Double latitude;
    private Double longitude;

    private long diveCount;
    private Double avgDepthMeters;
    private Double minDepthMeters;
    private Double maxDepthMeters;
    private Double avgTempCelsius;
    private Integer totalBottomMinutes;
    private LocalDate firstDiveDate;
    private LocalDate lastDiveDate;

    @Builder.Default
    private List<DiveSiteMonthDTO> byMonth = new ArrayList<>();

    @Builder.Default
    private List<DiveSiteDiveDTO> dives = new ArrayList<>();
}
