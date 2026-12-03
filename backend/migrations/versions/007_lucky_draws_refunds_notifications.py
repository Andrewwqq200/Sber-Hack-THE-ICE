from alembic import op

revision = "007_lucky_draws_refunds_notifications"
down_revision = "006_admin_trust_cashpoints"


def upgrade():
    op.execute("""
        ALTER TABLE smile_payments
            ADD COLUMN IF NOT EXISTS refunded boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS refunded_amount integer NOT NULL DEFAULT 0
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS smile_lucky_draws (
            id varchar(48) PRIMARY KEY,
            winner_account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
            winner_name varchar(80) NOT NULL,
            payment_id varchar(80) NOT NULL,
            shop varchar(120) NOT NULL,
            check_amount integer NOT NULL,
            prize_bonuses integer NOT NULL,
            status varchar(24) NOT NULL DEFAULT 'frozen',
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute(
        "CREATE INDEX IF NOT EXISTS smile_lucky_draws_created ON smile_lucky_draws(created_at DESC)"
    )
    op.execute("""
        CREATE TABLE IF NOT EXISTS smile_notifications (
            id varchar(64) PRIMARY KEY,
            account_id uuid NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
            kind varchar(32) NOT NULL,
            title varchar(140) NOT NULL,
            body text NOT NULL,
            is_read boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute(
        "CREATE INDEX IF NOT EXISTS smile_notifications_account_read ON smile_notifications(account_id, is_read, created_at DESC)"
    )


def downgrade():
    op.drop_index("smile_notifications_account_read", table_name="smile_notifications")
    op.drop_table("smile_notifications")
    op.drop_index("smile_lucky_draws_created", table_name="smile_lucky_draws")
    op.drop_table("smile_lucky_draws")
    op.execute("""
        ALTER TABLE smile_payments
            DROP COLUMN IF EXISTS refunded_amount,
            DROP COLUMN IF EXISTS refunded
    """)
