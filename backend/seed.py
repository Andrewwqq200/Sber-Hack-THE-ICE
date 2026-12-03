import argparse
import asyncio
from datetime import datetime, timedelta

from sqlalchemy import text

from app.core.db import IS_SQLITE, engine
from app.modules.smile.accounts import ADMIN_ID, ARTEM, MARINA, password_hasher
from app.modules.smile.repository import db_dt, db_uuid, rollback_simulation_cohort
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

    for account, login, name, pwd, is_admin, adj in [
        (MARINA, "marina", "Марина К.", demo_password, True, 0),
        (ARTEM, "artem", "Артём Р.", demo_password, False, 0),
        (ADMIN_ID, "admin", "Администратор", admin_password, True, 500),
    ]:
        await db.execute(text("""
            INSERT INTO smile_accounts (id, login, name, password_hash, is_admin, bonus_adjustment, created_at)
            VALUES (:id, :login, :name, :password, :is_admin, :adj, :created_at)
            ON CONFLICT (id) DO UPDATE SET
                password_hash = CASE WHEN smile_accounts.password_hash = '' THEN EXCLUDED.password_hash ELSE smile_accounts.password_hash END,
                is_admin = EXCLUDED.is_admin
        """), dict(
            id=db_uuid(account),
            login=login,
            name=name,
            password=pwd,
            is_admin=is_admin,
            adj=adj,
            created_at=db_dt(now),
        ))

    if reset:
        await rollback_simulation_cohort(db)
        await db.execute(text("""
            DELETE FROM smile_lucky_draws WHERE winner_account_id IN (:marina, :artem)
        """), dict(marina=db_uuid(MARINA), artem=db_uuid(ARTEM)))
        for table in (
            "smile_payments",
            "smile_challenge_claims",
            "smile_trial_rewards",
            "smile_streak_rewards",
            "smile_bonus_ledger",
            "smile_notifications",
        ):
            await db.execute(text(f"""
                DELETE FROM {table} WHERE account_id IN (:marina, :artem)
            """), dict(marina=db_uuid(MARINA), artem=db_uuid(ARTEM)))
        await db.execute(text("""
            UPDATE smile_accounts
            SET bonus_adjustment = 0, no_pin_limit = 1000, smile_paused = :paused, is_admin = :adm
            WHERE id = :marina
        """), dict(marina=db_uuid(MARINA), paused=False, adm=True))
        await db.execute(text("""
            UPDATE smile_accounts
            SET bonus_adjustment = 0, no_pin_limit = 1000, smile_paused = :paused, is_admin = :adm
            WHERE id = :artem
        """), dict(artem=db_uuid(ARTEM), paused=False, adm=False))

    for index, (days, method, amount, shop) in enumerate(FIXTURES):
        await db.execute(text("""
            INSERT INTO smile_payments(account_id,id,method,amount,shop,paid_at,pending)
            VALUES(:account,:id,:method,:amount,:shop,:paid,:pending)
            ON CONFLICT DO NOTHING
        """), dict(
            account=db_uuid(MARINA),
            id=f"seed-{index}",
            method=method,
            amount=amount,
            shop=shop,
            paid=db_dt(now - timedelta(days=days)),
            pending=86822 if index == 0 else 0,
        ))
    await db.execute(text("""
        INSERT INTO smile_lucky_draws(id, winner_account_id, winner_name, payment_id, shop, check_amount, prize_bonuses, status, created_at)
        VALUES('draw-seed-0', :account, 'Марина К.', 'seed-0', 'Зелёный маркет', 86822, 868, 'frozen', :created_at)
        ON CONFLICT DO NOTHING
    """), dict(account=db_uuid(MARINA), created_at=db_dt(now)))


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
