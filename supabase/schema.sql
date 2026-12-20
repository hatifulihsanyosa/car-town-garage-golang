CREATE TABLE IF NOT EXISTS garage_state (
  user_id TEXT PRIMARY KEY,
  garage_name TEXT NOT NULL DEFAULT 'Retro Car Town Garage',
  level INTEGER NOT NULL DEFAULT 1,
  cash INTEGER NOT NULL DEFAULT 1200,
  coins INTEGER NOT NULL DEFAULT 500,
  fuel INTEGER NOT NULL DEFAULT 0,
  last_claim_time TIMESTAMPTZ NOT NULL DEFAULT NOW() - INTERVAL '60 seconds',
  last_reward_time TIMESTAMPTZ NOT NULL DEFAULT NOW() - INTERVAL '60 seconds',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS claim_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  fuel_claimed INTEGER NOT NULL,
  fuel_after INTEGER NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO garage_state (user_id, garage_name, level, cash, coins, fuel, last_claim_time, last_reward_time)
VALUES ('player_1', 'Retro Car Town Garage', 1, 1200, 500, 0, NOW() - INTERVAL '60 seconds', NOW() - INTERVAL '60 seconds')
ON CONFLICT (user_id) DO NOTHING;