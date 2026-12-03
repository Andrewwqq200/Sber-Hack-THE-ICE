from uuid import uuid4

from sqlalchemy import text

DEFAULT_CONFIG = {
    "streak_3_bonuses": 3000,
    "streak_5_bonuses": 2000,
    "streak_7_bonuses": 4000,
    "league_pool_bonuses": 250000,
    "min_check_kopeks": 15000,
}


async def payment_history(db, account_id, now):
    result = await db.execute(text("""
        SELECT id, method, amount, shop, paid_at, pending
        FROM smile_payments WHERE account_id = :account AND paid_at <= :now ORDER BY paid_at DESC, id
    """), {"now": now, "account": account_id})
    return result.mappings().all()


async def save_payment(db, account_id, operation_id, method):
    params = {"account": account_id, "id": operation_id, "method": method}
    result = await db.execute(text("""
        INSERT INTO smile_payments(account_id, id, method, amount, shop, paid_at)
        VALUES(:account, :id, :method, 25000, 'Кофейня «Север»', now())
        ON CONFLICT DO NOTHING
        RETURNING method
    """), params)
    saved_method = result.scalar_one_or_none()
    if saved_method is not None:
        return saved_method
    return (await db.execute(text(
        "SELECT method FROM smile_payments WHERE account_id = :account AND id = :id"
    ), params)).scalar_one()


async def claimed_this_week(db, account_id, week_start):
    return bool((await db.execute(text("""
        SELECT EXISTS(SELECT 1 FROM smile_challenge_claims WHERE account_id = :account AND week_start = :week_start)
    """), {"week_start": week_start, "account": account_id})).scalar_one())


async def claim_challenge(db, account_id, week_start):
    await db.execute(text("""
        INSERT INTO smile_challenge_claims(account_id, week_start) VALUES(:account, :week_start)
        ON CONFLICT DO NOTHING
    """), {"week_start": week_start, "account": account_id})


async def lock_demo_account(db, account_id):
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:account, 361071))"),
                     {"account": str(account_id)})


async def season_claims(db, start, end):
    return dict((await db.execute(text("""
        SELECT account_id, COUNT(*) FROM smile_challenge_claims
        WHERE claimed_at >= :start AND claimed_at < :end GROUP BY account_id
    """), {"start": start, "end": end})).tuples().all())


async def season_payments(db, start, now):
    return (await db.execute(text("""
        SELECT account_id, method, amount, shop, paid_at FROM smile_payments
        WHERE paid_at >= :start AND paid_at <= :now ORDER BY paid_at DESC, id
    """), {"start": start, "now": now})).mappings().all()


async def league_accounts(db):
    return (await db.execute(text("SELECT id, name, is_admin FROM smile_accounts ORDER BY id"))).mappings().all()


async def account_meta(db, account_id):
    row = (await db.execute(text("""
        SELECT bonus_balance, is_admin, no_pin_limit, smile_paused, biometrics_enabled
        FROM smile_accounts WHERE id = :account
    """), {"account": account_id})).mappings().one_or_none()
    if row is None:
        return {
            "bonus_balance": 0,
            "is_admin": False,
            "no_pin_limit": 1000,
            "smile_paused": False,
            "biometrics_enabled": True,
        }
    return dict(row)


async def get_config(db) -> dict[str, int]:
    rows = (await db.execute(text("SELECT key, value_int FROM smile_config"))).tuples().all()
    cfg = dict(DEFAULT_CONFIG)
    for k, v in rows:
        cfg[k] = int(v)
    return cfg


async def set_config(db, updates: dict[str, int]):
    for key, val in updates.items():
        if key not in DEFAULT_CONFIG:
            continue
        await db.execute(text("""
            INSERT INTO smile_config(key, value_int) VALUES(:key, :val)
            ON CONFLICT (key) DO UPDATE SET value_int = EXCLUDED.value_int
        """), {"key": key, "val": int(val)})
    return await get_config(db)


async def claimed_streaks(db, account_id) -> set[int]:
    rows = (await db.execute(text(
        "SELECT milestone_days FROM smile_streak_claims WHERE account_id = :account"
    ), {"account": account_id})).scalars().all()
    return set(rows)


async def claim_streak_reward(db, account_id, days: int, reward_bonuses: int, title: str):
    inserted = (await db.execute(text("""
        INSERT INTO smile_streak_claims(account_id, milestone_days, reward_bonuses)
        VALUES(:account, :days, :reward)
        ON CONFLICT DO NOTHING
        RETURNING milestone_days
    """), {"account": account_id, "days": days, "reward": reward_bonuses})).scalar_one_or_none()
    if inserted is None:
        return False
    if reward_bonuses > 0:
        await db.execute(text("""
            UPDATE smile_accounts SET bonus_balance = bonus_balance + :reward WHERE id = :account
        """), {"account": account_id, "reward": reward_bonuses})
        await add_bonus_ledger(
            db,
            account_id,
            kind="streak",
            title=title,
            subtitle=f"Серия {days} дн. подряд",
            amount=reward_bonuses,
            status="credited",
            entry_id=f"streak-{account_id}-{days}",
        )
    return True


async def claimed_achievements(db, account_id) -> set[str]:
    rows = (await db.execute(text(
        "SELECT code FROM smile_achievement_claims WHERE account_id = :account"
    ), {"account": account_id})).scalars().all()
    return set(rows)


async def claim_achievement_reward(db, account_id, code: str, reward_bonuses: int, title: str):
    inserted = (await db.execute(text("""
        INSERT INTO smile_achievement_claims(account_id, code, reward_bonuses)
        VALUES(:account, :code, :reward)
        ON CONFLICT DO NOTHING
        RETURNING code
    """), {"account": account_id, "code": code, "reward": reward_bonuses})).scalar_one_or_none()
    if inserted is None:
        return False
    if reward_bonuses > 0:
        await db.execute(text("""
            UPDATE smile_accounts SET bonus_balance = bonus_balance + :reward WHERE id = :account
        """), {"account": account_id, "reward": reward_bonuses})
        await add_bonus_ledger(
            db,
            account_id,
            kind="achievement",
            title=title,
            subtitle="Награда за достижение",
            amount=reward_bonuses,
            status="credited",
            entry_id=f"ach-{account_id}-{code}",
        )
    return True


async def add_bonus_ledger(db, account_id, kind: str, title: str, subtitle: str, amount: int, status: str = "credited", entry_id: str | None = None):
    eid = entry_id or f"lg-{uuid4().hex[:16]}"
    await db.execute(text("""
        INSERT INTO smile_bonus_ledger(id, account_id, kind, title, subtitle, amount, status)
        VALUES(:id, :account, :kind, :title, :subtitle, :amount, :status)
        ON CONFLICT DO NOTHING
    """), {
        "id": eid,
        "account": account_id,
        "kind": kind,
        "title": title,
        "subtitle": subtitle,
        "amount": amount,
        "status": status,
    })


async def bonus_ledger(db, account_id):
    return (await db.execute(text("""
        SELECT id, kind, title, subtitle, amount, status, created_at
        FROM smile_bonus_ledger
        WHERE account_id = :account
        ORDER BY created_at DESC, id DESC
        LIMIT 40
    """), {"account": account_id})).mappings().all()


async def update_trust_settings(db, account_id, no_pin_limit: int | None, smile_paused: bool | None):
    if no_pin_limit is not None:
        await db.execute(text(
            "UPDATE smile_accounts SET no_pin_limit = :lim WHERE id = :account"
        ), {"lim": no_pin_limit, "account": account_id})
    if smile_paused is not None:
        await db.execute(text(
            "UPDATE smile_accounts SET smile_paused = :paused WHERE id = :account"
        ), {"paused": smile_paused, "account": account_id})
    return await account_meta(db, account_id)


async def list_cashpoints(db, include_inactive: bool = False):
    query = """
        SELECT id, title, address, category, lon, lat, verified_today, active
        FROM smile_cashpoints
    """
    if not include_inactive:
        query += " WHERE active = true"
    query += " ORDER BY created_at ASC, id ASC"
    return (await db.execute(text(query))).mappings().all()


async def create_cashpoint(db, title: str, address: str, category: str, lon: float, lat: float, verified_today: bool):
    cp_id = f"cp-{uuid4().hex[:8]}"
    row = (await db.execute(text("""
        INSERT INTO smile_cashpoints(id, title, address, category, lon, lat, verified_today, active)
        VALUES(:id, :title, :address, :category, :lon, :lat, :verified_today, true)
        RETURNING id, title, address, category, lon, lat, verified_today, active
    """), {
        "id": cp_id,
        "title": title,
        "address": address,
        "category": category,
        "lon": lon,
        "lat": lat,
        "verified_today": verified_today,
    })).mappings().one()
    return dict(row)


async def update_cashpoint(db, cp_id: str, fields: dict):
    allowed = {"title": "title", "address": "address", "category": "category", "verifiedToday": "verified_today", "active": "active"}
    sets = []
    params = {"id": cp_id}
    for k, col in allowed.items():
        if k in fields and fields[k] is not None:
            sets.append(f"{col} = :{col}")
            params[col] = fields[k]
    if not sets:
        row = (await db.execute(text(
            "SELECT id, title, address, category, lon, lat, verified_today, active FROM smile_cashpoints WHERE id = :id"
        ), {"id": cp_id})).mappings().one_or_none()
        return dict(row) if row else None
    row = (await db.execute(text(f"""
        UPDATE smile_cashpoints SET {", ".join(sets)}
        WHERE id = :id
        RETURNING id, title, address, category, lon, lat, verified_today, active
    """), params)).mappings().one_or_none()
    return dict(row) if row else None


async def delete_cashpoint(db, cp_id: str) -> bool:
    res = await db.execute(text("DELETE FROM smile_cashpoints WHERE id = :id RETURNING id"), {"id": cp_id})
    return res.scalar_one_or_none() is not None


async def admin_users(db):
    return (await db.execute(text("""
        SELECT id, login, name, bonus_balance, is_admin, smile_paused, no_pin_limit
        FROM smile_accounts
        ORDER BY created_at ASC, id ASC
    """))).mappings().all()


async def all_payments_for_admin(db):
    return (await db.execute(text("""
        SELECT account_id, id, method, amount, shop, paid_at, pending
        FROM smile_payments
        ORDER BY paid_at DESC
    """))).mappings().all()


async def adjust_user_bonus(db, user_id, delta_hundredths: int, reason: str):
    row = (await db.execute(text("""
        UPDATE smile_accounts
        SET bonus_balance = GREATEST(0, bonus_balance + :delta)
        WHERE id = CAST(:uid AS uuid)
        RETURNING id, bonus_balance
    """), {"uid": str(user_id), "delta": delta_hundredths})).mappings().one_or_none()
    if row is None:
        return None
    await add_bonus_ledger(
        db,
        row["id"],
        kind="admin",
        title="Бонусы от СберУлыбки" if delta_hundredths >= 0 else "Списание бонусов",
        subtitle=reason,
        amount=delta_hundredths,
        status="credited",
    )
    return dict(row)


async def insert_custom_payment(db, user_id, operation_id: str, method: str, amount_kopeks: int, shop: str, paid_at, pending_kopeks: int):
    await db.execute(text("""
        INSERT INTO smile_payments(account_id, id, method, amount, shop, paid_at, pending)
        VALUES(CAST(:account AS uuid), :id, :method, :amount, :shop, :paid_at, :pending)
    """), {
        "account": str(user_id),
        "id": operation_id,
        "method": method,
        "amount": amount_kopeks,
        "shop": shop,
        "paid_at": paid_at,
        "pending": pending_kopeks,
    })
    if pending_kopeks > 0:
        await add_bonus_ledger(
            db,
            user_id,
            kind="lucky_check",
            title="Счастливый чек",
            subtitle=shop,
            amount=pending_kopeks,
            status="pending",
        )


async def toggle_user_admin(db, user_id):
    row = (await db.execute(text("""
        UPDATE smile_accounts SET is_admin = NOT is_admin
        WHERE id = CAST(:uid AS uuid)
        RETURNING id, is_admin
    """), {"uid": str(user_id)})).mappings().one_or_none()
    return dict(row) if row else None
