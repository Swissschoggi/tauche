package com.tauche.tauche.dto;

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
public class ImportRequest {

    @Builder.Default
    private List<DiveLogDTO> dives = new ArrayList<>();

    @Builder.Default
    private List<EquipmentDTO> equipment = new ArrayList<>();

    @Builder.Default
    private List<CertificationDTO> certifications = new ArrayList<>();

    @Builder.Default
    private List<DiveTripDTO> trips = new ArrayList<>();
}
