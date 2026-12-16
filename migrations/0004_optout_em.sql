-- When the lead asked not to be contacted: starts the 12-month window after which even the block record is deleted.
ALTER TABLE leads ADD COLUMN optout_em INTEGER;
