package com.tauche.tauche.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.tauche.tauche.dto.DiveSiteDTO;
import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.DiveSite;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.DiveLogRepository;
import com.tauche.tauche.repository.DiveSiteRepository;

class DiveSiteServiceTest {

    @Test
    void resolveOrCreateNormalizesLocationAndLinksDive() {
        DiveSiteRepository siteRepository = mock(DiveSiteRepository.class);
        DiveLogRepository diveLogRepository = mock(DiveLogRepository.class);
        when(siteRepository.findByDiverAndNormalizedName(any(), any())).thenReturn(Optional.empty());
        when(siteRepository.save(any(DiveSite.class))).thenAnswer(invocation -> {
            DiveSite site = invocation.getArgument(0);
            site.setId(1L);
            return site;
        });

        DiveSiteService service = new DiveSiteService(siteRepository, diveLogRepository);
        Diver diver = Diver.builder().id(7L).email("diver@example.com").build();
        DiveLog dive = DiveLog.builder()
                .location("  Blue Corner,  Palau ")
                .diveSite("Blue Corner")
                .depthMeters(18.0)
                .durationMinutes(40)
                .build();

        DiveSite site = service.resolveOrCreate(diver, dive);

        assertNotNull(site);
        assertEquals("blue corner, palau", site.getNormalizedName());
        assertEquals("Blue Corner", site.getName());
        assertSame(site, dive.getSite());
    }

    @Test
    void aggregatesDiveHistoryForSite() {
        DiveSiteRepository siteRepository = mock(DiveSiteRepository.class);
        DiveLogRepository diveLogRepository = mock(DiveLogRepository.class);
        Diver diver = Diver.builder().id(7L).email("diver@example.com").build();
        DiveSite site = DiveSite.builder()
                .id(3L)
                .diver(diver)
                .name("Blue Corner")
                .normalizedName("blue corner, palau")
                .region("Blue Corner, Palau")
                .build();

        DiveLog first = DiveLog.builder()
                .id(1L)
                .date(LocalDate.of(2026, 1, 10))
                .location("Blue Corner, Palau")
                .depthMeters(20.0)
                .durationMinutes(40)
                .waterTemperatureCelsius(27.0)
                .site(site)
                .build();
        DiveLog second = DiveLog.builder()
                .id(2L)
                .date(LocalDate.of(2026, 1, 25))
                .location("Blue Corner, Palau")
                .depthMeters(30.0)
                .durationMinutes(50)
                .waterTemperatureCelsius(25.0)
                .site(site)
                .build();

        when(diveLogRepository.findByDiverIdAndSiteIsNull(7L)).thenReturn(List.of());
        when(siteRepository.findByDiverOrderByNameAsc(diver)).thenReturn(List.of(site));
        when(diveLogRepository.findByDiverId(7L)).thenReturn(List.of(first, second));
        when(diveLogRepository.findBySiteId(3L)).thenReturn(List.of(first, second));

        DiveSiteService service = new DiveSiteService(siteRepository, diveLogRepository);
        List<DiveSiteDTO> sites = service.getSitesForDiver(diver);

        assertEquals(1, sites.size());
        DiveSiteDTO dto = sites.get(0);
        assertEquals(2, dto.getDiveCount());
        assertEquals(25.0, dto.getAvgDepthMeters(), 0.001);
        assertEquals(30.0, dto.getMaxDepthMeters(), 0.001);
        assertEquals(90, dto.getTotalBottomMinutes());
        assertEquals(1, dto.getByMonth().size());
        assertEquals(2, dto.getByMonth().get(0).getDiveCount());
        assertEquals("2026-01", dto.getByMonth().get(0).getMonth());
    }
}
