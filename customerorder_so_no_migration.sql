-- Add SO No (Sales Order Number) column to customer order table
-- Run this on your PostgreSQL database after the main schema is applied.

ALTER TABLE crm_customerorder
  ADD COLUMN IF NOT EXISTS customerorder_so_no VARCHAR(100) NULL;

COMMENT ON COLUMN crm_customerorder.customerorder_so_no IS 'Sales Order Number (SO No)';

-- Optional: index if you need to search/filter by SO No
-- CREATE INDEX idx_customerorder_so_no ON crm_customerorder (customerorder_so_no);
