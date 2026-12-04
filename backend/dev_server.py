"""Local interactive dev server serving FastAPI + Expo web dist on SQLite."""
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
DIST_DIR = ROOT_DIR / "frontend" / "dist"
DB_PATH = BACKEND_DIR / ".local_dev.db"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{DB_PATH.as_posix()}")

import asyncio  # noqa: E402

from fastapi.responses import FileResponse, JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from sqlalchemy import text  # noqa: E402
import uvicorn  # noqa: E402

from app.core.db import engine  # noqa: E402
from app.main import app  # noqa: E402
from seed import reset_demo_data  # noqa: E402

DDL_STATEMENTS = [
    """CREATE TABLE IF NOT EXISTS smile_accounts (
        id text PRIMARY KEY,
        login varchar(32) NOT NULL UNIQUE,
        name varchar(60) NOT NULL,
        password_hash text NOT NULL,
        bonus_adjustment integer NOT NULL DEFAULT 0,
        is_admin integer NOT NULL DEFAULT 0,
        no_pin_limit integer NOT NULL DEFAULT 1000,
        smile_paused integer NOT NULL DEFAULT 0,
        biometrics_enabled integer NOT NULL DEFAULT 1,
        created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS smile_sessions (
        token_hash char(64) PRIMARY KEY,
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        expires_at text NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS smile_payments (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        id varchar(80) NOT NULL,
        method text NOT NULL CHECK(method IN ('smile', 'card')),
        amount integer NOT NULL CHECK(amount > 0),
        shop text NOT NULL,
        paid_at text NOT NULL,
        pending integer NOT NULL DEFAULT 0,
        refunded integer NOT NULL DEFAULT 0,
        refunded_amount integer NOT NULL DEFAULT 0,
        PRIMARY KEY (account_id, id)
    )""",
    "CREATE INDEX IF NOT EXISTS smile_account_payment_time ON smile_payments(account_id, paid_at)",
    """CREATE TABLE IF NOT EXISTS smile_lucky_draws (
        id varchar(48) PRIMARY KEY,
        winner_account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        winner_name varchar(80) NOT NULL,
        payment_id varchar(80) NOT NULL,
        shop varchar(120) NOT NULL,
        check_amount integer NOT NULL,
        prize_bonuses integer NOT NULL,
        status varchar(24) NOT NULL DEFAULT 'frozen',
        created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS smile_notifications (
        id varchar(64) PRIMARY KEY,
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        kind varchar(32) NOT NULL,
        title varchar(140) NOT NULL,
        body text NOT NULL,
        is_read integer NOT NULL DEFAULT 0,
        created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS smile_challenge_claims (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        week_start text NOT NULL,
        claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (account_id, week_start)
    )""",
    """CREATE TABLE IF NOT EXISTS smile_trial_rewards (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        week_start text NOT NULL,
        trial varchar(32) NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (account_id, week_start, trial)
    )""",
    """CREATE TABLE IF NOT EXISTS smile_streak_rewards (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        days integer NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (account_id, days)
    )""",
    """CREATE TABLE IF NOT EXISTS smile_bonus_ledger (
        id varchar(80) PRIMARY KEY,
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        kind varchar(32) NOT NULL,
        title varchar(120) NOT NULL,
        subtitle varchar(160) NOT NULL DEFAULT '',
        amount integer NOT NULL,
        status varchar(24) NOT NULL DEFAULT 'credited',
        created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS smile_cashpoints (
        id varchar(48) PRIMARY KEY,
        title varchar(120) NOT NULL,
        address varchar(160) NOT NULL,
        category varchar(32) NOT NULL CHECK (category IN (
            'coffee', 'groceries', 'pharmacy', 'restaurant', 'supermarket', 'beauty', 'fitness'
        )),
        lon real NOT NULL,
        lat real NOT NULL,
        verified_today integer NOT NULL DEFAULT 0,
        active integer NOT NULL DEFAULT 1,
        created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS smile_config (
        key varchar(64) PRIMARY KEY,
        value_int integer NOT NULL
    )""",
    """INSERT OR IGNORE INTO smile_config (key, value_int) VALUES
        ('streak_3', 15),
        ('streak_10', 40),
        ('streak_30', 100),
        ('streak_100', 1000),
        ('trial_share', 50),
        ('trial_five', 100),
        ('min_check_kopeks', 15000)
    """,
    """INSERT OR IGNORE INTO smile_cashpoints (id, title, address, category, lon, lat, verified_today, active) VALUES
        ('cp-1', 'Кофейня «Север»', 'ул. Кирова, 18', 'coffee', 129.7324, 62.0281, 1, 1),
        ('cp-2', 'Зелёный маркет', 'пр. Ленина, 25', 'groceries', 129.7362, 62.0296, 1, 1),
        ('cp-3', 'Аптека у сквера', 'ул. Кирова, 24', 'pharmacy', 129.7348, 62.0272, 1, 1),
        ('cp-4', 'Кофе с собой', 'ул. Орджоникидзе, 36', 'coffee', 129.7301, 62.0264, 1, 1),
        ('cp-5', 'Магазин «Город»', 'ул. Дзержинского, 14', 'groceries', 129.7390, 62.0312, 0, 1),
        ('cp-6', 'Аптека «Здоровье»', 'пр. Ленина, 17', 'pharmacy', 129.7285, 62.0290, 1, 1)
    """,
]


_REWARD_TABLES_DDL = {
    "smile_trial_rewards": """CREATE TABLE smile_trial_rewards_new (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        week_start text NOT NULL,
        trial varchar(32) NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (account_id, week_start, trial)
    )""",
    "smile_streak_rewards": """CREATE TABLE smile_streak_rewards_new (
        account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
        days integer NOT NULL,
        bonus integer NOT NULL CHECK(bonus >= 0),
        claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (account_id, days)
    )""",
}


async def _migrate_zero_bonus_tables(db):
    """Rebuild legacy SQLite reward tables if they still enforce CHECK(bonus > 0)."""
    rows = (await db.execute(text(
        "SELECT name, sql FROM sqlite_master WHERE type='table' AND name IN ('smile_trial_rewards', 'smile_streak_rewards')"
    ))).mappings().all()
    for row in rows:
        name = row["name"]
        sql = row["sql"] or ""
        if "bonus > 0" in sql and name in _REWARD_TABLES_DDL:
            await db.execute(text(f"DROP TABLE IF EXISTS {name}_new"))
            await db.execute(text(_REWARD_TABLES_DDL[name]))
            await db.execute(text(f"INSERT INTO {name}_new SELECT * FROM {name}"))
            await db.execute(text(f"DROP TABLE {name}"))
            await db.execute(text(f"ALTER TABLE {name}_new RENAME TO {name}"))


async def init_local_db(reset: bool = False):
    async with engine.begin() as db:
        for stmt in DDL_STATEMENTS:
            await db.execute(text(stmt))
        await _migrate_zero_bonus_tables(db)
        cols = {
            row[1]
            for row in (await db.execute(text("PRAGMA table_info(smile_payments)"))).all()
        }
        if "refunded" not in cols:
            await db.execute(text("ALTER TABLE smile_payments ADD COLUMN refunded integer NOT NULL DEFAULT 0"))
        if "refunded_amount" not in cols:
            await db.execute(text("ALTER TABLE smile_payments ADD COLUMN refunded_amount integer NOT NULL DEFAULT 0"))
        await reset_demo_data(db, reset=reset)


if DIST_DIR.exists():
    if (DIST_DIR / "_expo").exists():
        app.mount("/_expo", StaticFiles(directory=str(DIST_DIR / "_expo")), name="expo_static")
    if (DIST_DIR / "assets").exists():
        app.mount("/assets", StaticFiles(directory=str(DIST_DIR / "assets")), name="expo_assets")

    # Remove default root JSON route so SPA index.html serves at "/".
    app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/"]

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path in ("health", "docs", "openapi.json"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        candidate = DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST_DIR / "index.html")


if __name__ == "__main__":
    reset_flag = "--reset-demo" in sys.argv
    asyncio.run(init_local_db(reset=reset_flag))
    host = os.getenv("SMILE_DEV_HOST", "0.0.0.0")
    port = int(os.getenv("SMILE_DEV_PORT", "8280"))
    uvicorn.run(app, host=host, port=port, log_level="info")
