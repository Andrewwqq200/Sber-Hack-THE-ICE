import argparse
import asyncio
from datetime import datetime, timedelta

from sqlalchemy import text

from app.core.db import engine
from app.modules.smile.accounts import ARTEM, MARINA, password_hasher
from app.modules.smile.services import MOSCOW

FIXTURES = [
    (0, "smile", 86822, "Зелёный маркет"), (1, "smile", 42000, "Аптека у сквера"),
    (2, "smile", 25000, "Кофейня «Север»"), (3, "smile", 12000, "Кофе с собой"),
    (4, "smile", 36000, "Магазин «Город»"), (5, "card", 19000, "Кофейня «Север»"),
    (6, "card", 31000, "Зелёный маркет"),
]


async def seed(reset=False):
    now = datetime.now(MOSCOW)
    password = password_hasher.hash("demo12345")
    async with engine.begin() as db:
        for account, login, name in [(MARINA, "marina", "Марина К."), (ARTEM, "artem", "Артём Р.")]:
            await db.execute(text("""
                INSERT INTO smile_accounts (id, login, name, password_hash)
                VALUES (CAST(:id AS uuid), :login, :name, :password)
                ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash
                WHERE smile_accounts.password_hash = ''
            """), dict(id=account, login=login, name=name, password=password))
        if reset:
            for table in ("smile_payments", "smile_challenge_claims", "smile_trial_rewards", "smile_streak_rewards"):
                await db.execute(text(f"""
                    DELETE FROM {table} WHERE account_id IN (CAST(:marina AS uuid), CAST(:artem AS uuid))
                """), dict(marina=MARINA, artem=ARTEM))
        for index, (days, method, amount, shop) in enumerate(FIXTURES):
            await db.execute(text("""
                INSERT INTO smile_payments(account_id,id,method,amount,shop,paid_at,pending)
                VALUES(CAST(:account AS uuid),:id,:method,:amount,:shop,:paid,:pending)
                ON CONFLICT DO NOTHING
            """), dict(account=MARINA, id=f"seed-{index}", method=method, amount=amount,
                       shop=shop, paid=now-timedelta(days=days), pending=86822 if index == 0 else 0))
    await engine.dispose()
    if reset:
        print("Данные Марины и Артёма сброшены")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset-demo", action="store_true")
    asyncio.run(seed(parser.parse_args().reset_demo))
