package com.tauche.tauche.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.tauche.tauche.model.ApiKey;
import com.tauche.tauche.model.Diver;

public interface ApiKeyRepository extends JpaRepository<ApiKey, Long> {

    Optional<ApiKey> findByKeyHash(String keyHash);

    List<ApiKey> findByDiverAndIsActiveTrue(Diver diver);

    List<ApiKey> findByDiverId(Long diverId);
}
