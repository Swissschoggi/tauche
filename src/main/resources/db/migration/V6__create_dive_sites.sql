-- V6__create_dive_sites.sql
-- First-class dive sites. New dive logs link through dive_site_id; existing
-- text-based locations are backfilled by DiveSiteService on first access.
-- Numbered V6 to leave room for the cylinder-field migration (V5) that is a
-- separate feature branch.

CREATE TABLE IF NOT EXISTS dive_sites (
    id BIGSERIAL PRIMARY KEY,
    diver_id BIGINT NOT NULL REFERENCES divers(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    normalized_name VARCHAR(200) NOT NULL,
    region VARCHAR(255),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    created_at DATE NOT NULL DEFAULT CURRENT_DATE,
    updated_at DATE,
    CONSTRAINT uq_dive_sites_diver_name UNIQUE (diver_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_dive_sites_diver ON dive_sites(diver_id);

ALTER TABLE dive_logs
    ADD COLUMN IF NOT EXISTS dive_site_id BIGINT REFERENCES dive_sites(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dive_logs_site ON dive_logs(dive_site_id);
