package com.tauche.tauche.model;

import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * A reusable dive site owned by a diver. Aggregated stats are computed from the
 * dive logs linked to it, so the site record itself stores only identity and
 * coordinates.
 */
@Entity
@Table(
    name = "dive_sites",
    uniqueConstraints = @UniqueConstraint(name = "uq_dive_sites_diver_name", columnNames = {"diver_id", "normalized_name"})
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DiveSite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "diver_id", nullable = false)
    @JsonIgnore
    private Diver diver;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "normalized_name", nullable = false, length = 200)
    private String normalizedName;

    @Column(length = 255)
    private String region;

    private Double latitude;

    private Double longitude;

    @Builder.Default
    @Column(name = "created_at", nullable = false)
    private LocalDate createdAt = LocalDate.now();

    @Column(name = "updated_at")
    private LocalDate updatedAt;

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDate.now();
    }
}
