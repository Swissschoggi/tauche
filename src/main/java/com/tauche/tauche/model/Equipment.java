package com.tauche.tauche.model;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "equipment")
@Data
@EqualsAndHashCode(exclude = {"diveLogs", "diver"})
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Equipment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "diver_id", nullable = false)
    @JsonIgnore
    private Diver diver;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 50)
    private String category;

    @Column(name = "serial_number", length = 100)
    private String serialNumber;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "last_service_date")
    private LocalDate lastServiceDate;

    @Column(name = "service_interval_dives")
    private Integer serviceIntervalDives = 100;

    @Column(name = "service_interval_months")
    private Integer serviceIntervalMonths = 12;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @ManyToMany(mappedBy = "equipmentUsed")
    @JsonIgnore
    @Builder.Default
    private Set<DiveLog> diveLogs = new HashSet<>();
    
    @Column(length = 100)
    private String manufacturer;
    
    @Column(length = 100)
    private String model;
    
    @Column(name = "purchase_price")
    private Double purchasePrice;
    
    @Column(name = "last_service_notes", columnDefinition = "TEXT")
    private String lastServiceNotes;

    // Cylinder-specific fields. Nullable on purpose so one equipment table can
    // hold regulators, computers, suits, etc. Only meaningful when category is
    // a tank/cylinder type.
    @Column(name = "hydro_test_date")
    private LocalDate hydroTestDate;

    @Column(name = "visual_inspection_date")
    private LocalDate visualInspectionDate;

    @Column(name = "cylinder_volume_liters")
    private Double cylinderVolumeLiters;
}