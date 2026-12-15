-- Frozen snapshots of traffic from before the panel's own counter existed (estimates, not events).
CREATE TABLE historico (
  fonte TEXT PRIMARY KEY,           -- cloudflare | google
  dados TEXT NOT NULL,              -- JSON snapshot
  atualizado INTEGER NOT NULL       -- unix seconds
);
