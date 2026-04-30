-- Migration: Create invoice delivery schedules table
-- This table stores delivery schedules for invoices, allowing splitting invoice amounts into multiple payment schedules

-- Create crm_invoice_delivery_schedules table
-- First create the table without foreign key constraint
CREATE TABLE IF NOT EXISTS crm_invoice_delivery_schedules (
  delivery_schedule_id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  schedule_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  due_date DATE NOT NULL,
  schedule_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  schedule_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add foreign key constraint only if crm_invoice table exists
DO $$ 
BEGIN
  -- Check if crm_invoice table exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'crm_invoice') THEN
    -- Check if foreign key constraint doesn't already exist
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'fk_invoice_delivery_schedule' 
      AND table_schema = 'public'
      AND table_name = 'crm_invoice_delivery_schedules'
    ) THEN
      ALTER TABLE crm_invoice_delivery_schedules 
      ADD CONSTRAINT fk_invoice_delivery_schedule 
      FOREIGN KEY (invoice_id) REFERENCES public.crm_invoice (invoice_id) ON DELETE CASCADE;
    END IF;
  END IF;
END $$;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_delivery_schedule_invoice ON crm_invoice_delivery_schedules (invoice_id);
CREATE INDEX IF NOT EXISTS idx_delivery_schedule_due_date ON crm_invoice_delivery_schedules (due_date);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_delivery_schedule_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.schedule_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- Create trigger (drop first if it exists to avoid notice)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_delivery_schedule_modified_on' 
        AND tgrelid = 'crm_invoice_delivery_schedules'::regclass
    ) THEN
        DROP TRIGGER update_delivery_schedule_modified_on ON crm_invoice_delivery_schedules;
    END IF;
END $$;

CREATE TRIGGER update_delivery_schedule_modified_on
  BEFORE UPDATE ON crm_invoice_delivery_schedules
  FOR EACH ROW
  EXECUTE FUNCTION update_delivery_schedule_modified_on();

