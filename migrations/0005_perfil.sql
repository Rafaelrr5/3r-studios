-- Lead profile from the public business listing, plus WhatsApp activity filled by the daily sync.
-- The priority itself is computed on every read (lib/painel.js pontuar); the old stored `pontos` is no longer used.
ALTER TABLE leads ADD COLUMN segmento TEXT;          -- business category, e.g. "Chaveiro"
ALTER TABLE leads ADD COLUMN site TEXT;              -- current site or link
ALTER TABLE leads ADD COLUMN situacao_site TEXT;     -- sem_site | site_fora | site_ruim | site_ok
ALTER TABLE leads ADD COLUMN nota_google REAL;
ALTER TABLE leads ADD COLUMN avaliacoes INTEGER;
ALTER TABLE leads ADD COLUMN endereco TEXT;          -- public business address
ALTER TABLE leads ADD COLUMN whatsapp_ok INTEGER NOT NULL DEFAULT 0;  -- agreed to receive WhatsApp messages
ALTER TABLE leads ADD COLUMN ultima_resposta INTEGER;  -- unix seconds of their latest human reply
ALTER TABLE leads ADD COLUMN ultima_interacao INTEGER; -- unix seconds of the latest WhatsApp message either way
UPDATE leads SET pontos = NULL;
