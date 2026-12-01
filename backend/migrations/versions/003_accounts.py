from alembic import op

revision = "003_accounts"
down_revision = "002_checkpoint"


def upgrade():
    op.execute("""CREATE TABLE smile_accounts (
        id uuid PRIMARY KEY,
        login varchar(32) NOT NULL UNIQUE,
        name varchar(60) NOT NULL,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
    )""")
    op.execute("""CREATE TABLE smile_sessions (
        token_hash char(64) PRIMARY KEY,
        account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
    )""")
    # Keep purchases from the earlier single-user demo under Marina's stable ID.
    op.execute("""INSERT INTO smile_accounts (id, login, name, password_hash)
        VALUES ('00000000-0000-4000-8000-000000000001', 'marina', 'Марина К.', '')""")
    op.execute("""ALTER TABLE smile_payments ADD COLUMN account_id uuid NOT NULL
        DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES smile_accounts(id)""")
    op.execute("ALTER TABLE smile_payments ALTER COLUMN account_id DROP DEFAULT")
    op.execute("ALTER TABLE smile_payments DROP CONSTRAINT smile_payments_pkey")
    op.execute("ALTER TABLE smile_payments ADD PRIMARY KEY (account_id, id)")
    op.execute("CREATE INDEX smile_account_payment_time ON smile_payments(account_id, paid_at)")
    op.execute("""ALTER TABLE smile_challenge_claims ADD COLUMN account_id uuid NOT NULL
        DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES smile_accounts(id)""")
    op.execute("ALTER TABLE smile_challenge_claims ALTER COLUMN account_id DROP DEFAULT")
    op.execute("ALTER TABLE smile_challenge_claims DROP CONSTRAINT smile_challenge_claims_pkey")
    op.execute("ALTER TABLE smile_challenge_claims ADD PRIMARY KEY (account_id, week_start)")


def downgrade():
    op.execute("""DELETE FROM smile_challenge_claims
                  WHERE account_id != '00000000-0000-4000-8000-000000000001'""")
    op.execute("""DELETE FROM smile_payments
                  WHERE account_id != '00000000-0000-4000-8000-000000000001'""")
    for table, key in [("smile_challenge_claims", "week_start"), ("smile_payments", "id")]:
        op.execute(f"ALTER TABLE {table} DROP COLUMN account_id")
        op.execute(f"ALTER TABLE {table} ADD PRIMARY KEY ({key})")
    op.drop_table("smile_sessions")
    op.drop_table("smile_accounts")
