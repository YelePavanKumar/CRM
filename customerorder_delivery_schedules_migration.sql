-- Migration: Create customer order delivery schedules table
-- This table stores delivery schedules for customer orders, allowing splitting order quantities into multiple delivery schedules

-- Create crm_customerorder_delivery_schedules table (without foreign key first)
CREATE TABLE IF NOT EXISTS crm_customerorder_delivery_schedules (
  delivery_schedule_id BIGSERIAL PRIMARY KEY,
  customerorder_id INT NOT NULL,
  schedule_quantity DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  delivery_date DATE NOT NULL,
  schedule_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  schedule_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add foreign key constraint only if crm_customerorder table exists
DO $$ 
BEGIN
  -- Check if crm_customerorder table exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'crm_customerorder') THEN
    -- Check if foreign key constraint doesn't already exist
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'fk_customerorder_delivery_schedule' 
      AND table_schema = 'public'
      AND table_name = 'crm_customerorder_delivery_schedules'
    ) THEN
      ALTER TABLE crm_customerorder_delivery_schedules 
      ADD CONSTRAINT fk_customerorder_delivery_schedule 
      FOREIGN KEY (customerorder_id) REFERENCES public.crm_customerorder (customerorder_id) ON DELETE CASCADE;
    END IF;
  END IF;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_customerorder_delivery_schedule_order ON crm_customerorder_delivery_schedules (customerorder_id);
CREATE INDEX IF NOT EXISTS idx_customerorder_delivery_schedule_delivery_date ON crm_customerorder_delivery_schedules (delivery_date);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_customerorder_delivery_schedule_modified_on()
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
        WHERE tgname = 'update_customerorder_delivery_schedule_modified_on' 
        AND tgrelid = 'crm_customerorder_delivery_schedules'::regclass
    ) THEN
        DROP TRIGGER update_customerorder_delivery_schedule_modified_on ON crm_customerorder_delivery_schedules;
    END IF;
END $$;

CREATE TRIGGER update_customerorder_delivery_schedule_modified_on
  BEFORE UPDATE ON crm_customerorder_delivery_schedules
  FOR EACH ROW
  EXECUTE FUNCTION update_customerorder_delivery_schedule_modified_on();

