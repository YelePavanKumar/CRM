-- Adds pin code to crm_customer (PostgreSQL)
-- Safe to re-run due to IF NOT EXISTS.

ALTER TABLE crm_customer
ADD COLUMN IF NOT EXISTS customer_pin_code VARCHAR(20);

