-- V5__add_cylinder_fields_to_equipment.sql
-- Cylinder-specific tracking on the shared equipment table. All columns are
-- nullable so regulators, computers, suits and other gear are unaffected.

ALTER TABLE equipment
    ADD COLUMN IF NOT EXISTS hydro_test_date DATE,
    ADD COLUMN IF NOT EXISTS visual_inspection_date DATE,
    ADD COLUMN IF NOT EXISTS cylinder_volume_liters DOUBLE PRECISION;

-- Optional supporting index for "what needs inspection soon" style queries.
CREATE INDEX IF NOT EXISTS idx_equipment_hydro_test_date ON equipment(hydro_test_date);
CREATE INDEX IF NOT EXISTS idx_equipment_visual_inspection_date ON equipment(visual_inspection_date);
