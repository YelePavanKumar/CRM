-- Create crm_bbc table for BBC (Booking, Billing and Collection) payments
CREATE TABLE IF NOT EXISTS crm_bbc (
  bbc_payment_id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  customer_id INT NOT NULL,
  bbc_payment_amount DECIMAL(15,2) NOT NULL,
  bbc_payment_date DATE NOT NULL,
  bbc_payment_method VARCHAR(50),
  bbc_payment_notes TEXT,
  -- Online payment fields
  bbc_transaction_id VARCHAR(255),
  bbc_reference_number VARCHAR(255),
  -- Cheque fields
  bbc_cheque_number VARCHAR(100),
  bbc_cheque_date DATE,
  -- DD fields
  bbc_dd_number VARCHAR(100),
  bbc_dd_date DATE,
  -- Bank name (used for cheque, RTGS, NEFT, DD)
  bbc_bank_name VARCHAR(255),
  -- Invoice amount tracking fields
  bbc_total_amount DECIMAL(15,2),
  bbc_already_paid_amount DECIMAL(15,2) DEFAULT 0.00,
  bbc_pending_amount DECIMAL(15,2),
  bbc_payment_created_by BIGINT,
  bbc_payment_created_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  bbc_payment_modified_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  bbc_payment_modified_by BIGINT
);

-- Add foreign key constraints
DO $$ 
BEGIN
  -- Check and add foreign key to crm_invoice
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_invoice') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_1' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_1 
      FOREIGN KEY (invoice_id) REFERENCES crm_invoice (invoice_id) ON DELETE RESTRICT;
    END IF;
  END IF;

  -- Check and add foreign key to crm_customer
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_customer') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_2' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_2 
      FOREIGN KEY (customer_id) REFERENCES crm_customer (customer_id) ON DELETE RESTRICT;
    END IF;
  END IF;

  -- Check and add foreign key to crm_employee (created_by)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'crm_employee') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_3' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_3 
      FOREIGN KEY (bbc_payment_created_by) REFERENCES crm_employee (employee_id);
    END IF;

    -- Check and add foreign key to crm_employee (modified_by)
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints 
      WHERE constraint_name = 'crm_bbc_ibfk_4' AND table_name = 'crm_bbc'
    ) THEN
      ALTER TABLE crm_bbc 
      ADD CONSTRAINT crm_bbc_ibfk_4 
      FOREIGN KEY (bbc_payment_modified_by) REFERENCES crm_employee (employee_id);
    END IF;
  END IF;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_bbc_invoice_id ON crm_bbc (invoice_id);
CREATE INDEX IF NOT EXISTS idx_bbc_customer_id ON crm_bbc (customer_id);
CREATE INDEX IF NOT EXISTS idx_bbc_payment_date ON crm_bbc (bbc_payment_date);
CREATE INDEX IF NOT EXISTS idx_bbc_created_on ON crm_bbc (bbc_payment_created_on);
CREATE INDEX IF NOT EXISTS idx_bbc_payment_method ON crm_bbc (bbc_payment_method);

-- Create trigger for updating modified_on timestamp
CREATE OR REPLACE FUNCTION update_bbc_modified_on()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.bbc_payment_modified_on = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_bbc_modified_on ON crm_bbc;
CREATE TRIGGER update_bbc_modified_on
  BEFORE UPDATE ON crm_bbc
  FOR EACH ROW
  EXECUTE FUNCTION update_bbc_modified_on();

-- If table already exists, add new columns
DO $$ 
BEGIN
  -- Add payment_method column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_payment_method'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_payment_method VARCHAR(50);
  END IF;

  -- Add transaction_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_transaction_id'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_transaction_id VARCHAR(255);
  END IF;

  -- Add reference_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_reference_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_reference_number VARCHAR(255);
  END IF;

  -- Add cheque_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_cheque_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_cheque_number VARCHAR(100);
  END IF;

  -- Add cheque_date column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_cheque_date'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_cheque_date DATE;
  END IF;

  -- Add dd_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_dd_number'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_dd_number VARCHAR(100);
  END IF;

  -- Add dd_date column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_dd_date'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_dd_date DATE;
  END IF;

  -- Add bank_name column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_bank_name'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_bank_name VARCHAR(255);
  END IF;

  -- Add total_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_total_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_total_amount DECIMAL(15,2);
  END IF;

  -- Add already_paid_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_already_paid_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_already_paid_amount DECIMAL(15,2) DEFAULT 0.00;
  END IF;

  -- Add pending_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_pending_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_pending_amount DECIMAL(15,2);
  END IF;

  -- Add index for payment_method if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE tablename = 'crm_bbc' AND indexname = 'idx_bbc_payment_method'
  ) THEN
    CREATE INDEX idx_bbc_payment_method ON crm_bbc (bbc_payment_method);
  END IF;
END $$;

-- Initialize existing payment records with invoice amounts
DO $$
BEGIN
  -- Update existing records to populate total_amount, already_paid_amount, and pending_amount
  UPDATE crm_bbc bbc
  SET 
    bbc_total_amount = COALESCE(
      (SELECT invoice_grand_total 
       FROM crm_invoice 
       WHERE invoice_id = bbc.invoice_id), 
      bbc.bbc_total_amount
    ),
    bbc_already_paid_amount = COALESCE(
      (SELECT SUM(bbc2.bbc_payment_amount) 
       FROM crm_bbc bbc2 
       WHERE bbc2.invoice_id = bbc.invoice_id 
         AND bbc2.bbc_payment_created_on <= bbc.bbc_payment_created_on), 
      0.00
    ),
    bbc_pending_amount = COALESCE(
      (SELECT invoice_grand_total 
       FROM crm_invoice 
       WHERE invoice_id = bbc.invoice_id), 
      0.00
    ) - COALESCE(
      (SELECT SUM(bbc2.bbc_payment_amount) 
       FROM crm_bbc bbc2 
       WHERE bbc2.invoice_id = bbc.invoice_id 
         AND bbc2.bbc_payment_created_on <= bbc.bbc_payment_created_on), 
      0.00
    )
  WHERE bbc_total_amount IS NULL 
     OR bbc_already_paid_amount IS NULL 
     OR bbc_pending_amount IS NULL;
END $$;
