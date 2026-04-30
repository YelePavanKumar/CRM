-- Add Order Reference column to customer order table (SO No, PO No, Contract No)
-- Run this on your PostgreSQL database.

ALTER TABLE crm_customerorder
  ADD COLUMN IF NOT EXISTS customerorder_order_reference VARCHAR(50) NULL DEFAULT 'SO No';

COMMENT ON COLUMN crm_customerorder.customerorder_order_reference IS 'Order reference type: SO No, PO No, or Contract No';

-- Optional: constrain allowed values (uncomment if desired)
-- ALTER TABLE crm_customerorder ADD CONSTRAINT chk_order_reference
--   CHECK (customerorder_order_reference IN ('SO No', 'PO No', 'Contract No'));
