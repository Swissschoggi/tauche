package com.tauche.tauche.controller;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tauche.tauche.dto.CertificationDTO;
import com.tauche.tauche.dto.DiveLogDTO;
import com.tauche.tauche.dto.DiveTripDTO;
import com.tauche.tauche.dto.EquipmentDTO;
import com.tauche.tauche.dto.ImportRequest;
import com.tauche.tauche.model.Certification;
import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.DiveTrip;
import com.tauche.tauche.model.DiveTripDive;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.model.Equipment;
import com.tauche.tauche.repository.CertificationRepository;
import com.tauche.tauche.repository.DiveLogRepository;
import com.tauche.tauche.repository.DiveTripRepository;
import com.tauche.tauche.repository.EquipmentRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@RequestMapping("/api/import")
@RequiredArgsConstructor
public class ImportController {

    private final DiveLogRepository diveLogRepository;
    private final EquipmentRepository equipmentRepository;
    private final CertificationRepository certificationRepository;
    private final DiveTripRepository diveTripRepository;

    @PostMapping
    public ResponseEntity<Map<String, Object>> importData(
            @AuthenticationPrincipal Diver diver,
            @RequestBody ImportRequest request) {

        int divesCreated = 0;
        int equipmentCreated = 0;
        int certsCreated = 0;
        int tripsCreated = 0;

        List<Equipment> savedEquipment = new ArrayList<>();

        if (request.getEquipment() != null) {
            for (EquipmentDTO dto : request.getEquipment()) {
                Equipment item = Equipment.builder()
                        .diver(diver)
                        .name(dto.getName())
                        .category(dto.getCategory())
                        .serialNumber(dto.getSerialNumber())
                        .manufacturer(dto.getManufacturer())
                        .model(dto.getModel())
                        .purchaseDate(dto.getPurchaseDate())
                        .purchasePrice(dto.getPurchasePrice())
                        .lastServiceDate(dto.getLastServiceDate())
                        .lastServiceNotes(dto.getLastServiceNotes())
                        .serviceIntervalDives(dto.getServiceIntervalDives())
                        .serviceIntervalMonths(dto.getServiceIntervalMonths())
                        .notes(dto.getNotes())
                        .isActive(true)
                        .build();
                savedEquipment.add(equipmentRepository.save(item));
                equipmentCreated++;
            }
            log.info("Imported {} equipment items for diver {}", equipmentCreated, diver.getId());
        }

        List<DiveLog> savedDives = new ArrayList<>();

        if (request.getDives() != null) {
            for (DiveLogDTO dto : request.getDives()) {
                DiveLog diveLog = DiveLog.builder()
                        .diver(diver)
                        .diveTitle(dto.getDiveTitle())
                        .date(dto.getDate())
                        .location(dto.getLocation())
                        .latitude(dto.getLatitude())
                        .longitude(dto.getLongitude())
                        .diveType(dto.getDiveType())
                        .divePurpose(dto.getDivePurpose())
                        .diveSite(dto.getDiveSite())
                        .depthMeters(dto.getDepthMeters())
                        .cylinderVolumeLiters(dto.getCylinderVolumeLiters())
                        .durationMinutes(dto.getDurationMinutes())
                        .waterTemperatureCelsius(dto.getWaterTemperatureCelsius())
                        .visibilityMeters(dto.getVisibilityMeters())
                        .waterType(dto.getWaterType())
                        .weather(dto.getWeather())
                        .suit(dto.getSuit())
                        .weightKg(dto.getWeightKg())
                        .gas(dto.getGas())
                        .pressureStartBar(dto.getPressureStartBar())
                        .pressureEndBar(dto.getPressureEndBar())
                        .buddy(dto.getBuddy())
                        .diveCenter(dto.getDiveCenter())
                        .notes(dto.getNotes())
                        .imagePath(dto.getImagePath())
                        .build();

                if (dto.getEquipmentIds() != null && !dto.getEquipmentIds().isEmpty()) {
                    java.util.Set<Equipment> equipmentSet = new java.util.HashSet<>();
                    for (Long eqId : dto.getEquipmentIds()) {
                        equipmentRepository.findById(eqId).ifPresent(equipmentSet::add);
                    }
                    diveLog.setEquipmentUsed(equipmentSet);
                }

                savedDives.add(diveLogRepository.save(diveLog));
                divesCreated++;
            }
            log.info("Imported {} dives for diver {}", divesCreated, diver.getId());
        }

        if (request.getCertifications() != null) {
            for (CertificationDTO dto : request.getCertifications()) {
                Certification cert = Certification.builder()
                        .diver(diver)
                        .certificationName(dto.getCertificationName())
                        .agency(dto.getAgency())
                        .maxDepth(dto.getMaxDepth())
                        .dateIssued(dto.getDateIssued())
                        .expiryDate(dto.getExpiryDate())
                        .certificationNumber(dto.getCertificationNumber())
                        .isActive(true)
                        .build();
                certificationRepository.save(cert);
                certsCreated++;
            }
            log.info("Imported {} certifications for diver {}", certsCreated, diver.getId());
        }

        if (request.getTrips() != null) {
            for (DiveTripDTO dto : request.getTrips()) {
                DiveTrip trip = DiveTrip.builder()
                        .diver(diver)
                        .tripName(dto.getTripName())
                        .description(dto.getDescription())
                        .destination(dto.getDestination())
                        .latitude(dto.getLatitude())
                        .longitude(dto.getLongitude())
                        .startDate(dto.getStartDate())
                        .endDate(dto.getEndDate())
                        .isActive(true)
                        .build();
                diveTripRepository.save(trip);
                tripsCreated++;
            }
            log.info("Imported {} trips for diver {}", tripsCreated, diver.getId());
        }

        return ResponseEntity.ok(Map.of(
                "divesCreated", divesCreated,
                "equipmentCreated", equipmentCreated,
                "certificationsCreated", certsCreated,
                "tripsCreated", tripsCreated
        ));
    }
}
