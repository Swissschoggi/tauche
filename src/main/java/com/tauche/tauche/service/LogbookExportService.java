package com.tauche.tauche.service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;

import org.springframework.stereotype.Service;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import com.tauche.tauche.model.Certification;
import com.tauche.tauche.model.DiveGas;
import com.tauche.tauche.model.DiveLog;
import com.tauche.tauche.model.Diver;
import com.tauche.tauche.repository.CertificationRepository;

import lombok.RequiredArgsConstructor;

/**
 * Builds a printable, agency/operator/insurer-friendly logbook PDF. This is
 * deliberately distinct from the social single-dive share page: it contains the
 * diver identity, certifications, a date-ranged dive table and lifetime/period
 * totals. Signature and stamp fields are intentionally omitted in v1; the
 * bottom of the document keeps clear space so they can be added without a
 * layout redesign.
 */
@Service
@RequiredArgsConstructor
public class LogbookExportService {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    private static final Color INK = new Color(0x1a, 0x1a, 0x1a);
    private static final Color MUTED = new Color(0x55, 0x5f, 0x6d);
    private static final Color RULE = new Color(0xc9, 0xd1, 0xdb);
    private static final Color HEADER_BG = new Color(0xee, 0xf2, 0xf6);
    private static final Color ZEBRA = new Color(0xf7, 0xf9, 0xfb);

    private final CertificationRepository certificationRepository;

    public byte[] generate(Diver diver, List<DiveLog> allDives, LocalDate from, LocalDate to, boolean metric) {
        List<DiveLog> dives = allDives.stream()
                .filter(d -> d.getDate() != null)
                .filter(d -> from == null || !d.getDate().isBefore(from))
                .filter(d -> to == null || !d.getDate().isAfter(to))
                .sorted(Comparator.comparing(DiveLog::getDate))
                .toList();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 42, 42, 48, 54);
        try {
            PdfWriter writer = PdfWriter.getInstance(document, out);
            writer.setPageEvent(new LogbookFooter());
            document.open();

            addHeader(document, diver);
            addCertifications(document, diver);
            addSummary(document, dives, from, to, metric);
            addDiveTable(document, dives, metric);

            document.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new RuntimeException("Failed to generate logbook PDF", e);
        }
    }

    private void addHeader(Document document, Diver diver) throws DocumentException {
        Font title = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 22, INK);
        Font subtitle = FontFactory.getFont(FontFactory.HELVETICA, 10, MUTED);

        Paragraph heading = new Paragraph("Tauche — Dive Logbook", title);
        heading.setSpacingAfter(2);
        document.add(heading);

        Paragraph identity = new Paragraph("Diver: " + diver.getEmail(), subtitle);
        identity.setSpacingAfter(12);
        document.add(identity);

        document.add(thinRule());
    }

    private void addCertifications(Document document, Diver diver) throws DocumentException {
        Font label = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, INK);
        Font body = FontFactory.getFont(FontFactory.HELVETICA, 10, INK);
        Font muted = FontFactory.getFont(FontFactory.HELVETICA, 9, MUTED);

        Paragraph section = new Paragraph("Certifications", label);
        section.setSpacingBefore(14);
        section.setSpacingAfter(4);
        document.add(section);

        List<Certification> certifications = certificationRepository.findByDiverAndIsActiveTrue(diver);
        if (certifications.isEmpty()) {
            document.add(new Paragraph("No active certifications on file.", muted));
        } else {
            for (Certification cert : certifications) {
                StringBuilder line = new StringBuilder()
                        .append(cert.getCertificationName())
                        .append(" — ")
                        .append(cert.getAgency());
                if (cert.getCertificationNumber() != null && !cert.getCertificationNumber().isBlank()) {
                    line.append(" · No. ").append(cert.getCertificationNumber());
                }
                if (cert.getDateIssued() != null) {
                    line.append(" · issued ").append(DATE.format(cert.getDateIssued()));
                }
                document.add(new Paragraph(line.toString(), body));
            }
        }
    }

    private void addSummary(Document document, List<DiveLog> dives, LocalDate from, LocalDate to, boolean metric) throws DocumentException {
        Font label = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, INK);
        Font body = FontFactory.getFont(FontFactory.HELVETICA, 10, INK);

        int totalMinutes = dives.stream()
                .map(DiveLog::getDurationMinutes)
                .filter(java.util.Objects::nonNull)
                .mapToInt(Integer::intValue)
                .sum();

        Paragraph section = new Paragraph("Summary", label);
        section.setSpacingBefore(16);
        section.setSpacingAfter(4);
        document.add(section);

        document.add(new Paragraph("Total dives: " + dives.size(), body));
        document.add(new Paragraph("Cumulative bottom time: " + formatDuration(totalMinutes), body));
        if (from != null || to != null) {
            String range = (from != null ? DATE.format(from) : "start")
                    + " to "
                    + (to != null ? DATE.format(to) : "today");
            document.add(new Paragraph("Date range: " + range, body));
        }
        if (!dives.isEmpty()) {
            document.add(new Paragraph(
                    "Logged between " + DATE.format(dives.get(0).getDate())
                            + " and " + DATE.format(dives.get(dives.size() - 1).getDate()),
                    body));
        }
        document.add(new Paragraph("Depth units: " + (metric ? "metres" : "feet"), body));
    }

    private void addDiveTable(Document document, List<DiveLog> dives, boolean metric) throws DocumentException {
        Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, INK);
        Font cellFont = FontFactory.getFont(FontFactory.HELVETICA, 9, INK);
        Font emptyFont = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 10, MUTED);

        PdfPTable table = new PdfPTable(new float[] { 2.0f, 4.2f, 1.7f, 1.7f, 2.0f });
        table.setWidthPercentage(100);
        table.setSpacingBefore(16);
        table.setHeaderRows(1); // repeat column headings on every page

        addHeaderCell(table, "Date", headerFont);
        addHeaderCell(table, "Site", headerFont);
        addHeaderCell(table, "Depth", headerFont);
        addHeaderCell(table, "Duration", headerFont);
        addHeaderCell(table, "Gas", headerFont);

        if (dives.isEmpty()) {
            PdfPCell empty = new PdfPCell(new Phrase("No dives in the selected range.", emptyFont));
            empty.setColspan(5);
            empty.setPadding(10);
            empty.setBorderColor(RULE);
            empty.setHorizontalAlignment(Element.ALIGN_CENTER);
            table.addCell(empty);
        } else {
            boolean zebra = false;
            for (DiveLog dive : dives) {
                Color bg = zebra ? ZEBRA : Color.WHITE;
                zebra = !zebra;
                addBodyCell(table, DATE.format(dive.getDate()), cellFont, bg);
                addBodyCell(table, siteName(dive), cellFont, bg);
                addBodyCell(table, formatDepth(dive.getDepthMeters(), metric), cellFont, bg);
                addBodyCell(table, dive.getDurationMinutes() != null ? dive.getDurationMinutes() + " min" : "—", cellFont, bg);
                addBodyCell(table, gasLabel(dive.getGas()), cellFont, bg);
            }
        }

        document.add(table);

        // Reserved space for future signatures / operator stamps. Intentionally
        // no fields in v1, just breathing room and a note.
        document.add(new Paragraph(" ", cellFont));
        Paragraph reserved = new Paragraph(
                "Verification space reserved for a dive operation or certifying agency.",
                FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, MUTED));
        reserved.setSpacingBefore(28);
        document.add(reserved);
    }

    private Paragraph thinRule() {
        Paragraph rule = new Paragraph(new Chunk(new com.lowagie.text.pdf.draw.LineSeparator(0.6f, 100, RULE, Element.ALIGN_CENTER, -2)));
        rule.setSpacingAfter(6);
        return rule;
    }

    private void addHeaderCell(PdfPTable table, String text, Font font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBackgroundColor(HEADER_BG);
        cell.setBorderColor(RULE);
        cell.setPadding(6);
        table.addCell(cell);
    }

    private void addBodyCell(PdfPTable table, String text, Font font, Color background) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBackgroundColor(background);
        cell.setBorderColor(RULE);
        cell.setPadding(6);
        table.addCell(cell);
    }

    private String siteName(DiveLog dive) {
        if (dive.getDiveSite() != null && !dive.getDiveSite().isBlank()) {
            return dive.getDiveSite();
        }
        return dive.getLocation() != null ? dive.getLocation() : "—";
    }

    private String formatDepth(Double depthMeters, boolean metric) {
        if (depthMeters == null) {
            return "—";
        }
        if (metric) {
            return String.format("%.1f m", depthMeters);
        }
        return String.format("%.0f ft", depthMeters * 3.28084);
    }

    private String formatDuration(int totalMinutes) {
        int hours = totalMinutes / 60;
        int minutes = totalMinutes % 60;
        if (hours == 0) {
            return minutes + " min";
        }
        return hours + " h " + minutes + " min";
    }

    private String gasLabel(DiveGas gas) {
        if (gas == null) {
            return "—";
        }
        return switch (gas) {
            case AIR -> "Air";
            case EANX32 -> "Nitrox 32%";
            case EANX36 -> "Nitrox 36%";
            case EANX40 -> "Nitrox 40%";
            case ENRICHED -> "Enriched air";
            case TRIMIX -> "Trimix";
            case REBREATHER -> "Rebreather";
        };
    }

    private static final class LogbookFooter extends PdfPageEventHelper {
        private final Font font = FontFactory.getFont(FontFactory.HELVETICA, 8, MUTED);

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            Phrase footer = new Phrase(
                    "Tauche logbook export · generated " + LocalDate.now() + " · page " + writer.getPageNumber(),
                    font);
            ColumnText.showTextAligned(
                    writer.getDirectContent(),
                    Element.ALIGN_CENTER,
                    footer,
                    (document.left() + document.right()) / 2,
                    document.bottom() - 24,
                    0);
        }
    }
}
