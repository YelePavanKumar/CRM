-- SQL Migration: Add visit reminder tracking columns to weekly tasks
-- Run this script to add support for visit reminder notifications

-- Add columns to track reminder status
ALTER TABLE crm_weekly_tasks 
ADD COLUMN IF NOT EXISTS task_reminder_sent BOOLEAN DEFAULT FALSE;

ALTER TABLE crm_weekly_tasks 
ADD COLUMN IF NOT EXISTS task_reminder_sent_on TIMESTAMP DEFAULT NULL;

-- Create index for efficient querying of unsent reminders
CREATE INDEX IF NOT EXISTS idx_weekly_tasks_reminder_sent 
ON crm_weekly_tasks (task_reminder_sent, task_date);

-- Verification query - run this to check the columns were added
-- SELECT column_name, data_type, is_nullable, column_default 
-- FROM information_schema.columns 
-- WHERE table_name = 'crm_weekly_tasks' 
-- AND column_name IN ('task_reminder_sent', 'task_reminder_sent_on');

-- Example: Test query to find tasks that need reminders
-- SELECT task_id, task_title, task_date, employee_id, task_reminder_sent
-- FROM crm_weekly_tasks
-- WHERE task_date = CURRENT_DATE + INTERVAL '1 day'
--   AND task_status = 'scheduled'
--   AND (task_reminder_sent IS NULL OR task_reminder_sent = false);







