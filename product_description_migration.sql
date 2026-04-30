-- Add product_description column to crm_product
-- Run this migration to support product description on add/edit and in proposal/invoice PDFs

-- Option 1: Simple ALTER (PostgreSQL 9.5+)
ALTER TABLE crm_product ADD COLUMN IF NOT EXISTS product_description TEXT;

-- Option 2: Safe block for older PostgreSQL or when you need conditional logic
-- DO $$
-- BEGIN
--   IF NOT EXISTS (
--     SELECT 1 FROM information_schema.columns
--     WHERE table_schema = 'public'
--       AND table_name = 'crm_product'
--       AND column_name = 'product_description'
--   ) THEN
--     ALTER TABLE crm_product ADD COLUMN product_description TEXT;
--   END IF;
-- END $$;
