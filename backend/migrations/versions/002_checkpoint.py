from alembic import op

revision = "002_checkpoint"
down_revision = "001_demo"


def upgrade():
    op.execute("""CREATE TABLE smile_challenge_claims (
        week_start date PRIMARY KEY,
        claimed_at timestamptz NOT NULL DEFAULT now()
    )""")


def downgrade():
    op.drop_table("smile_challenge_claims")
