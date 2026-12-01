from alembic import op
revision = "001_demo"
down_revision = None

def upgrade():
    op.execute("""CREATE TABLE smile_payments (
        id varchar(80) PRIMARY KEY, method text NOT NULL CHECK(method IN ('smile','card')),
        amount integer NOT NULL CHECK(amount > 0), shop text NOT NULL,
        paid_at timestamptz NOT NULL, pending integer NOT NULL DEFAULT 0)""")
    op.execute("CREATE INDEX smile_payment_time ON smile_payments(paid_at)")

def downgrade():
    op.drop_table("smile_payments")

