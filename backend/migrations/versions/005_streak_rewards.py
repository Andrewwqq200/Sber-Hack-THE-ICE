from alembic import op

revision = "005_streak_rewards"
down_revision = "004_trial_rewards"


def upgrade():
    op.execute("""CREATE TABLE smile_streak_rewards (
        account_id uuid NOT NULL REFERENCES smile_accounts(id),
        days integer NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (account_id, days)
    )""")


def downgrade():
    op.drop_table("smile_streak_rewards")
