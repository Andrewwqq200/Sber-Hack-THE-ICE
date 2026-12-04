from alembic import op

revision = "009_cashpoint_categories"
down_revision = "008_allow_zero_bonus"


def upgrade():
    op.execute("""
        ALTER TABLE smile_cashpoints
            DROP CONSTRAINT IF EXISTS smile_cashpoints_category_check,
            ADD CONSTRAINT smile_cashpoints_category_check CHECK (
                category IN ('coffee', 'groceries', 'pharmacy', 'restaurant', 'supermarket', 'beauty', 'fitness')
            )
    """)


def downgrade():
    op.execute("""
        UPDATE smile_cashpoints SET category = 'groceries'
        WHERE category NOT IN ('coffee', 'groceries', 'pharmacy')
    """)
    op.execute("""
        ALTER TABLE smile_cashpoints
            DROP CONSTRAINT IF EXISTS smile_cashpoints_category_check,
            ADD CONSTRAINT smile_cashpoints_category_check CHECK (category IN ('coffee', 'groceries', 'pharmacy'))
    """)
