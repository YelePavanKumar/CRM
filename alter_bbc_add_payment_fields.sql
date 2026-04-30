-- Add total_amount, already_paid_amount, and pending_amount fields to existing crm_bbc table
-- Run this script if the crm_bbc table already exists

DO $$ 
BEGIN
  -- Add bbc_total_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_total_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_total_amount DECIMAL(15,2);
    RAISE NOTICE 'Added column bbc_total_amount';
  ELSE
    RAISE NOTICE 'Column bbc_total_amount already exists';
  END IF;

  -- Add bbc_already_paid_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_already_paid_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_already_paid_amount DECIMAL(15,2) DEFAULT 0.00;
    RAISE NOTICE 'Added column bbc_already_paid_amount';
  ELSE
    RAISE NOTICE 'Column bbc_already_paid_amount already exists';
  END IF;

  -- Add bbc_pending_amount column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'crm_bbc' AND column_name = 'bbc_pending_amount'
  ) THEN
    ALTER TABLE crm_bbc ADD COLUMN bbc_pending_amount DECIMAL(15,2);
    RAISE NOTICE 'Added column bbc_pending_amount';
  ELSE
    RAISE NOTICE 'Column bbc_pending_amount already exists';
  END IF;
END $$;

-- Initialize existing payment records with invoice amounts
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

-- Add comments to columns
COMMENT ON COLUMN crm_bbc.bbc_total_amount IS 'Total invoice amount at the time of this payment';
COMMENT ON COLUMN crm_bbc.bbc_already_paid_amount IS 'Cumulative total amount paid up to and including this payment';
COMMENT ON COLUMN crm_bbc.bbc_pending_amount IS 'Remaining pending amount after this payment (total_amount - already_paid_amount)';
