-- Sales funnel: prospect priority, outreach touches with a follow-up cadence, opt-out and loss reason.
ALTER TABLE leads ADD COLUMN pontos INTEGER;                     -- 0-100 prospect priority (explained in a note)
ALTER TABLE leads ADD COLUMN toques INTEGER NOT NULL DEFAULT 0;  -- outreach messages sent
ALTER TABLE leads ADD COLUMN ultimo_toque INTEGER;               -- unix seconds of the last touch
ALTER TABLE leads ADD COLUMN respondeu INTEGER;                  -- unix seconds the lead first answered (stage moved to conversa or beyond)
ALTER TABLE leads ADD COLUMN optout INTEGER NOT NULL DEFAULT 0;  -- 1 = asked not to be contacted again
ALTER TABLE leads ADD COLUMN motivo TEXT;                        -- why it was lost
