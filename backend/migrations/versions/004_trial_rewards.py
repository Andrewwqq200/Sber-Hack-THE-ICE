from alembic import op

revision = "004_trial_rewards"
down_revision = "003_accounts"


def upgrade():
    op.execute("""CREATE TABLE smile_trial_rewards (
        account_id uuid NOT NULL REFERENCES smile_accounts(id),
        week_start date NOT NULL,
        trial varchar(32) NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (account_id, week_start, trial)
    )""")


def downgrade():
    op.drop_table("smile_trial_rewards")
