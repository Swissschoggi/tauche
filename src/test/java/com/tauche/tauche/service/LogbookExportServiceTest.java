package com.tauche.tauche.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.tauche.tauche.model.DiveGas;
import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.CertificationRepository;

class LogbookExportServiceTest {

    @Test
    void generatesPdfForDivesInsideTheRange() {
        CertificationRepository certificationRepository = mock(CertificationRepository.class);
        when(certificationRepository.findByDiverAndIsActiveTrue(any())).thenReturn(List.of());

        LogbookExportService service = new LogbookExportService(certificationRepository);
        Diver diver = Diver.builder().id(1L).email("diver@example.com").build();
        DiveLog dive = DiveLog.builder()
                .date(LocalDate.of(2026, 1, 2))
                .diveTitle("Blue Corner")
                .location("Blue Corner, Palau")
                .diveSite("Blue Corner")
                .depthMeters(18.0)
                .durationMinutes(40)
                .gas(DiveGas.EANX32)
                .build();

        byte[] pdf = service.generate(
                diver,
                List.of(dive),
                LocalDate.of(2026, 1, 1),
                LocalDate.of(2026, 12, 31),
                true);

        assertNotNull(pdf);
        assertTrue(pdf.length > 500);
        assertEquals('%', pdf[0]);
        assertEquals('P', pdf[1]);
    }
}
