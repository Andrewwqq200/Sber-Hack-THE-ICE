import argparse
import asyncio
from datetime import datetime, timedelta

from sqlalchemy import text

from app.core.db import engine
from app.modules.smile.accounts import ADMIN_ID, ARTEM, MARINA, password_hasher
from app.modules.smile.services import MOSCOW

FIXTURES = [
    (0, "smile", 86822, "Зелёный маркет"), (1, "smile", 42000, "Аптека у сквера"),
    (2, "smile", 25000, "Кофейня «Север»"), (3, "smile", 12000, "Кофе с собой"),
    (4, "smile", 36000, "Магазин «Город»"), (5, "card", 19000, "Кофейня «Север»"),
    (6, "card", 31000, "Зелёный маркет"),
]


async def reset_demo_data(db, reset=False):
    now = datetime.now(MOSCOW)
    demo_password = password_hasher.hash("demo12345")
    admin_password = password_hasher.hash("admin12345")

    for account, login, name, pwd, is_admin, balance in [
        (MARINA, "marina", "Марина К.", demo_password, True, 24500),
        (ARTEM, "artem", "Артём Р.", demo_password, False, 5000),
        (ADMIN_ID, "admin", "Администратор", admin_password, True, 50000),
    ]:
        await db.execute(text("""
            INSERT INTO smile_accounts (id, login, name, password_hash, is_admin, bonus_balance)
            VALUES (CAST(:id AS uuid), :login, :name, :password, :is_admin, :balance)
            ON CONFLICT (id) DO UPDATE SET
                password_hash = CASE WHEN smile_accounts.password_hash = '' THEN EXCLUDED.password_hash ELSE smile_accounts.password_hash END,
                is_admin = EXCLUDED.is_admin
        """), dict(id=account, login=login, name=name, password=pwd, is_admin=is_admin, balance=balance))

    if reset:
        for table in (
            "smile_payments",
            "smile_challenge_claims",
            "smile_streak_claims",
            "smile_achievement_claims",
            "smile_bonus_ledger",
        ):
            await db.execute(text(f"""
                DELETE FROM {table} WHERE account_id IN (CAST(:marina AS uuid), CAST(:artem AS uuid))
            """), dict(marina=MARINA, artem=ARTEM))
        await db.execute(text("""
            UPDATE smile_accounts
            SET bonus_balance = 24500, no_pin_limit = 1000, smile_paused = false, is_admin = true
            WHERE id = CAST(:marina AS uuid)
        """), dict(marina=MARINA))
        await db.execute(text("""
            UPDATE smile_accounts
            SET bonus_balance = 5000, no_pin_limit = 1000, smile_paused = false, is_admin = false
            WHERE id = CAST(:artem AS uuid)
        """), dict(artem=ARTEM))

    for index, (days, method, amount, shop) in enumerate(FIXTURES):
        await db.execute(text("""
            INSERT INTO smile_payments(account_id,id,method,amount,shop,paid_at,pending)
            VALUES(CAST(:account AS uuid),:id,:method,:amount,:shop,:paid,:pending)
            ON CONFLICT DO NOTHING
        """), dict(
            account=MARINA,
            id=f"seed-{index}",
            method=method,
            amount=amount,
            shop=shop,
            paid=now - timedelta(days=days),
            pending=86822 if index == 0 else 0,
        ))

    for lid, kind, title, subtitle, amount, status in [
        ("seed-ledger-welcome", "welcome", "Приветственный бонус", "За подключение оплаты улыбкой", 24500, "credited"),
        ("seed-ledger-lucky", "lucky_check", "Счастливый чек", "Зелёный маркет", 86822, "pending"),
    ]:
        await db.execute(text("""
            INSERT INTO smile_bonus_ledger(id, account_id, kind, title, subtitle, amount, status)
            VALUES(:id, CAST(:account AS uuid), :kind, :title, :subtitle, :amount, :status)
            ON CONFLICT DO NOTHING
        """), dict(id=lid, account=MARINA, kind=kind, title=title, subtitle=subtitle, amount=amount, status=status))


async def seed(reset=False):
    async with engine.begin() as db:
        await reset_demo_data(db, reset=reset)
    await engine.dispose()
    if reset:
        print("Данные Марины и Артёма сброшены")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset-demo", action="store_true")
    asyncio.run(seed(parser.parse_args().reset_demo))
