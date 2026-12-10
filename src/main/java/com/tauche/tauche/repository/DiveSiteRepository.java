package com.tauche.tauche.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.tauche.tauche.model.DiveSite;
import com.tauche.tauche.model.Diver;

@Repository
public interface DiveSiteRepository extends JpaRepository<DiveSite, Long> {

    List<DiveSite> findByDiverOrderByNameAsc(Diver diver);

    Optional<DiveSite> findByDiverAndNormalizedName(Diver diver, String normalizedName);
}
