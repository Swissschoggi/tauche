package com.tauche.tauche.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DiveSiteMonthDTO {
    private String month;
    private long diveCount;
    private Double avgDepthMeters;
    private Double avgTempCelsius;
}
