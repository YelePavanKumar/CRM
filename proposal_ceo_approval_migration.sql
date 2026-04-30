-- =============================================================================
-- Proposal CEO approval — enum migration (PostgreSQL)
-- Run once against your CRM database (backup first).
-- =============================================================================
-- New statuses:
--   pending_ceo_approval — created proposal, waiting for CEO (Sham)
--   ceo_approved         — CEO approved; team may send to customer
-- =============================================================================

-- PostgreSQL 15+ (idempotent — safe to re-run):
ALTER TYPE proposal_status_enum ADD VALUE IF NOT EXISTS 'pending_ceo_approval';
ALTER TYPE proposal_status_enum ADD VALUE IF NOT EXISTS 'ceo_approved';

-- If your server is older than 15, IF NOT EXISTS is not supported. Comment out
-- the two lines above and run these instead (run once; ignore "already exists" errors):
--
-- ALTER TYPE proposal_status_enum ADD VALUE 'pending_ceo_approval';
-- ALTER TYPE proposal_status_enum ADD VALUE 'ceo_approved';
