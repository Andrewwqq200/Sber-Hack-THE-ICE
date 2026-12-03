from alembic import op

revision = "008_allow_zero_bonus"
down_revision = "007_lucky_draws_refunds_notifications"


def upgrade():
    op.execute("""
        ALTER TABLE smile_trial_rewards
            DROP CONSTRAINT IF EXISTS smile_trial_rewards_bonus_check,
            ADD CONSTRAINT smile_trial_rewards_bonus_check CHECK (bonus >= 0)
    """)
    op.execute("""
        ALTER TABLE smile_streak_rewards
            DROP CONSTRAINT IF EXISTS smile_streak_rewards_bonus_check,
            ADD CONSTRAINT smile_streak_rewards_bonus_check CHECK (bonus >= 0)
    """)


def downgrade():
    op.execute("""
        ALTER TABLE smile_trial_rewards
            DROP CONSTRAINT IF EXISTS smile_trial_rewards_bonus_check,
            ADD CONSTRAINT smile_trial_rewards_bonus_check CHECK (bonus > 0)
    """)
    op.execute("""
        ALTER TABLE smile_streak_rewards
            DROP CONSTRAINT IF EXISTS smile_streak_rewards_bonus_check,
            ADD CONSTRAINT smile_streak_rewards_bonus_check CHECK (bonus > 0)
    """)
