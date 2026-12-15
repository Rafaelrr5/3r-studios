-- Site metrics (cookieless: no identifier, no IP) and the private CRM.
CREATE TABLE eventos (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,              -- unix seconds
  tipo TEXT NOT NULL,               -- view | whatsapp | email
  pagina TEXT NOT NULL,
  botao TEXT,
  origem TEXT,                      -- referrer host, empty = direct
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  aparelho TEXT,                    -- celular | computador
  pais TEXT,
  idioma TEXT
);
CREATE INDEX eventos_ts ON eventos(ts);

CREATE TABLE leads (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  empresa TEXT, telefone TEXT, email TEXT,
  origem TEXT NOT NULL DEFAULT 'outro',
  servico TEXT,
  etapa TEXT NOT NULL DEFAULT 'novo',
  valor INTEGER,                    -- centavos
  proximo TEXT,                     -- YYYY-MM-DD, next follow-up
  criado INTEGER NOT NULL,
  atualizado INTEGER NOT NULL
);
CREATE UNIQUE INDEX leads_telefone ON leads(telefone) WHERE telefone IS NOT NULL AND telefone <> '';
CREATE INDEX leads_etapa ON leads(etapa);

CREATE TABLE notas (
  id INTEGER PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  texto TEXT NOT NULL
);
CREATE INDEX notas_lead ON notas(lead_id);

-- Failed panel logins per IP, kept one day, for the 5-per-15-minutes lockout.
CREATE TABLE tentativas (ip TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX tentativas_ip ON tentativas(ip, ts);
