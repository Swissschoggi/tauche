package com.tauche.tauche.dto;

import java.time.LocalDate;

import com.tauche.tauche.model.DiveGas;
import com.tauche.tauche.model.DiveLog;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DiveSiteDiveDTO {
    private Long id;
    private LocalDate date;
    private String title;
    private String diveSite;
    private Double depthMeters;
    private Integer durationMinutes;
    private DiveGas gas;

    public static DiveSiteDiveDTO fromEntity(DiveLog dive) {
        return DiveSiteDiveDTO.builder()
                .id(dive.getId())
                .date(dive.getDate())
                .title(dive.getDiveTitle())
                .diveSite(dive.getDiveSite())
                .depthMeters(dive.getDepthMeters())
                .durationMinutes(dive.getDurationMinutes())
                .gas(dive.getGas())
                .build();
    }
}
