from alembic import op

revision = "004_gamification_admin"
down_revision = "003_accounts"


def upgrade():
    op.execute("""
        ALTER TABLE smile_accounts
            ADD COLUMN bonus_balance integer NOT NULL DEFAULT 0,
            ADD COLUMN is_admin boolean NOT NULL DEFAULT false,
            ADD COLUMN no_pin_limit integer NOT NULL DEFAULT 1000,
            ADD COLUMN smile_paused boolean NOT NULL DEFAULT false,
            ADD COLUMN biometrics_enabled boolean NOT NULL DEFAULT true
    """)
    op.execute("""
        CREATE TABLE smile_streak_claims (
            account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
            milestone_days integer NOT NULL,
            reward_bonuses integer NOT NULL,
            claimed_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (account_id, milestone_days)
        )
    """)
    op.execute("""
        CREATE TABLE smile_achievement_claims (
            account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
            code varchar(48) NOT NULL,
            reward_bonuses integer NOT NULL DEFAULT 0,
            claimed_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (account_id, code)
        )
    """)
    op.execute("""
        CREATE TABLE smile_bonus_ledger (
            id varchar(80) PRIMARY KEY,
            account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
            kind varchar(32) NOT NULL,
            title varchar(120) NOT NULL,
            subtitle varchar(160) NOT NULL DEFAULT '',
            amount integer NOT NULL,
            status varchar(24) NOT NULL DEFAULT 'credited',
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute(
        "CREATE INDEX smile_bonus_ledger_account_time ON smile_bonus_ledger(account_id, created_at DESC)"
    )
    op.execute("""
        CREATE TABLE smile_cashpoints (
            id varchar(48) PRIMARY KEY,
            title varchar(120) NOT NULL,
            address varchar(160) NOT NULL,
            category varchar(32) NOT NULL CHECK (category IN ('coffee', 'groceries', 'pharmacy')),
            lon double precision NOT NULL,
            lat double precision NOT NULL,
            verified_today boolean NOT NULL DEFAULT false,
            active boolean NOT NULL DEFAULT true,
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute("""
        CREATE TABLE smile_config (
            key varchar(64) PRIMARY KEY,
            value_int integer NOT NULL
        )
    """)
    op.execute("""
        INSERT INTO smile_config (key, value_int) VALUES
            ('streak_3_bonuses', 3000),
            ('streak_5_bonuses', 2000),
            ('streak_7_bonuses', 4000),
            ('league_pool_bonuses', 250000),
            ('min_check_kopeks', 15000)
        ON CONFLICT DO NOTHING
    """)
    op.execute("""
        INSERT INTO smile_cashpoints (id, title, address, category, lon, lat, verified_today, active) VALUES
            ('cp-1', 'Кофейня «Север»', 'ул. Кирова, 18', 'coffee', 129.7324, 62.0281, true, true),
            ('cp-2', 'Зелёный маркет', 'пр. Ленина, 25', 'groceries', 129.7362, 62.0296, true, true),
            ('cp-3', 'Аптека у сквера', 'ул. Кирова, 24', 'pharmacy', 129.7348, 62.0272, true, true),
            ('cp-4', 'Кофе с собой', 'ул. Орджоникидзе, 36', 'coffee', 129.7301, 62.0264, true, true),
            ('cp-5', 'Магазин «Город»', 'ул. Дзержинского, 14', 'groceries', 129.7390, 62.0312, false, true),
            ('cp-6', 'Аптека «Здоровье»', 'пр. Ленина, 17', 'pharmacy', 129.7285, 62.0290, true, true)
        ON CONFLICT DO NOTHING
    """)
    op.execute("""
        UPDATE smile_accounts
        SET is_admin = true, bonus_balance = 24500
        WHERE id = '00000000-0000-4000-8000-000000000001'
    """)


def downgrade():
    op.drop_table("smile_config")
    op.drop_table("smile_cashpoints")
    op.drop_index("smile_bonus_ledger_account_time", table_name="smile_bonus_ledger")
    op.drop_table("smile_bonus_ledger")
    op.drop_table("smile_achievement_claims")
    op.drop_table("smile_streak_claims")
    op.execute("""
        ALTER TABLE smile_accounts
            DROP COLUMN biometrics_enabled,
            DROP COLUMN smile_paused,
            DROP COLUMN no_pin_limit,
            DROP COLUMN is_admin,
            DROP COLUMN bonus_balance
    """)
