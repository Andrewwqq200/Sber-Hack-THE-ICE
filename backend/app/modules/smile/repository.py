from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import text

from app.core.db import IS_SQLITE

DEFAULT_CONFIG = {
    "streak_3": 15,
    "streak_10": 40,
    "streak_30": 100,
    "streak_100": 1000,
    "trial_share": 50,
    "trial_five": 100,
    "min_check_kopeks": 15000,
}


def db_uuid(val):
    if IS_SQLITE:
        return str(val)
    return val if isinstance(val, UUID) else UUID(str(val))


def db_dt(val: datetime):
    return val.isoformat() if IS_SQLITE else val


def db_date(val: date):
    return val.isoformat() if IS_SQLITE else val


def now_param():
    now = datetime.now(timezone.utc)
    return now.isoformat() if IS_SQLITE else now


def fmt_shop(shop: str) -> str:
    """Wrap shop name in «...» unless it already contains quotes."""
    if "«" in shop or '"' in shop:
        return shop
    return f"«{shop}»"


async def payment_history(db, account_id, now):
    result = await db.execute(text("""
        SELECT id, method, amount, shop, paid_at, pending, refunded, refunded_amount
        FROM smile_payments WHERE account_id = :account AND paid_at <= :now ORDER BY paid_at DESC, id
    """), {"now": db_dt(now), "account": db_uuid(account_id)})
    return result.mappings().all()


async def save_payment(db, account_id, operation_id, method):
    params = {
        "account": db_uuid(account_id),
        "id": operation_id,
        "method": method,
        "paid_at": now_param(),
    }
    result = await db.execute(text("""
        INSERT INTO smile_payments(account_id, id, method, amount, shop, paid_at)
        VALUES(:account, :id, :method, 25000, 'Кофейня «Север»', :paid_at)
        ON CONFLICT DO NOTHING
        RETURNING method
    """), params)
    saved_method = result.scalar_one_or_none()
    if saved_method is not None:
        return saved_method
    return (await db.execute(text(
        "SELECT method FROM smile_payments WHERE account_id = :account AND id = :id"
    ), {"account": db_uuid(account_id), "id": operation_id})).scalar_one()


async def claimed_this_week(db, account_id, week_start):
    row = (await db.execute(text("""
        SELECT 1 FROM smile_challenge_claims WHERE account_id = :account AND week_start = :week_start
    """), {"week_start": db_date(week_start), "account": db_uuid(account_id)})).first()
    return row is not None


async def total_claims(db, account_id):
    return int((await db.execute(text(
        "SELECT COUNT(*) FROM smile_challenge_claims WHERE account_id = :account"
    ), {"account": db_uuid(account_id)})).scalar_one())


async def trial_rewards(db, account_id):
    return (await db.execute(text("""
        SELECT trial, week_start, bonus, claimed_at FROM smile_trial_rewards
        WHERE account_id = :account ORDER BY claimed_at DESC, trial
    """), {"account": db_uuid(account_id)})).mappings().all()


async def save_trial_reward(db, account_id, week_start, trial, bonus):
    await db.execute(text("""
        INSERT INTO smile_trial_rewards(account_id, week_start, trial, bonus, claimed_at)
        VALUES(:account, :week_start, :trial, :bonus, :claimed_at) ON CONFLICT DO NOTHING
    """), {
        "account": db_uuid(account_id),
        "week_start": db_date(week_start),
        "trial": trial,
        "bonus": bonus,
        "claimed_at": now_param(),
    })


async def streak_rewards(db, account_id):
    return (await db.execute(text("""
        SELECT days, bonus, claimed_at FROM smile_streak_rewards WHERE account_id = :account
    """), {"account": db_uuid(account_id)})).mappings().all()


async def save_streak_reward(db, account_id, days, bonus):
    await db.execute(text("""
        INSERT INTO smile_streak_rewards(account_id, days, bonus, claimed_at)
        VALUES(:account, :days, :bonus, :claimed_at) ON CONFLICT DO NOTHING
    """), {
        "account": db_uuid(account_id),
        "days": days,
        "bonus": bonus,
        "claimed_at": now_param(),
    })


async def claim_challenge(db, account_id, week_start):
    await db.execute(text("""
        INSERT INTO smile_challenge_claims(account_id, week_start, claimed_at)
        VALUES(:account, :week_start, :claimed_at)
        ON CONFLICT DO NOTHING
    """), {
        "week_start": db_date(week_start),
        "account": db_uuid(account_id),
        "claimed_at": now_param(),
    })


async def lock_demo_account(db, account_id):
    if IS_SQLITE:
        return
    await db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:account, 361071))"),
        {"account": str(account_id)},
    )


async def season_claims(db, start, end):
    rows = (await db.execute(text("""
        SELECT account_id, COUNT(*) FROM smile_challenge_claims
        WHERE claimed_at >= :start AND claimed_at < :end GROUP BY account_id
    """), {"start": db_dt(start), "end": db_dt(end)})).tuples().all()
    return {str(acc): int(cnt) for acc, cnt in rows}


async def season_payments(db, start, now):
    return (await db.execute(text("""
        SELECT account_id, method, amount, shop, paid_at, refunded, refunded_amount FROM smile_payments
        WHERE paid_at >= :start AND paid_at <= :now ORDER BY paid_at DESC, id
    """), {"start": db_dt(start), "now": db_dt(now)})).mappings().all()


async def league_accounts(db):
    return (await db.execute(text("SELECT id, name, is_admin FROM smile_accounts ORDER BY id"))).mappings().all()


async def account_meta(db, account_id):
    row = (await db.execute(text("""
        SELECT bonus_adjustment, is_admin, no_pin_limit, smile_paused, biometrics_enabled
        FROM smile_accounts WHERE id = :account
    """), {"account": db_uuid(account_id)})).mappings().one_or_none()
    if row is None:
        return {
            "bonus_adjustment": 0,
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


async def add_bonus_ledger(
    db,
    account_id,
    kind: str,
    title: str,
    subtitle: str,
    amount: int,
    status: str = "credited",
    entry_id: str | None = None,
):
    eid = entry_id or f"lg-{uuid4().hex[:16]}"
    await db.execute(text("""
        INSERT INTO smile_bonus_ledger(id, account_id, kind, title, subtitle, amount, status, created_at)
        VALUES(:id, :account, :kind, :title, :subtitle, :amount, :status, :created_at)
        ON CONFLICT DO NOTHING
    """), {
        "id": eid,
        "account": db_uuid(account_id),
        "kind": kind,
        "title": title,
        "subtitle": subtitle,
        "amount": amount,
        "status": status,
        "created_at": now_param(),
    })


async def bonus_ledger(db, account_id):
    return (await db.execute(text("""
        SELECT id, kind, title, subtitle, amount, status, created_at
        FROM smile_bonus_ledger
        WHERE account_id = :account
        ORDER BY created_at DESC, id DESC
        LIMIT 40
    """), {"account": db_uuid(account_id)})).mappings().all()


async def update_trust_settings(db, account_id, no_pin_limit: int | None, smile_paused: bool | None):
    aid = db_uuid(account_id)
    if no_pin_limit is not None:
        await db.execute(
            text("UPDATE smile_accounts SET no_pin_limit = :lim WHERE id = :account"),
            {"lim": no_pin_limit, "account": aid},
        )
    if smile_paused is not None:
        await db.execute(
            text("UPDATE smile_accounts SET smile_paused = :paused WHERE id = :account"),
            {"paused": smile_paused, "account": aid},
        )
    return await account_meta(db, account_id)


async def list_cashpoints(db, include_inactive: bool = False):
    query = """
        SELECT id, title, address, category, lon, lat, verified_today, active
        FROM smile_cashpoints
    """
    if not include_inactive:
        query += " WHERE active = true" if not IS_SQLITE else " WHERE active = 1"
    query += " ORDER BY created_at ASC, id ASC"
    return (await db.execute(text(query))).mappings().all()


async def create_cashpoint(db, title: str, address: str, category: str, lon: float, lat: float, verified_today: bool):
    cp_id = f"cp-{uuid4().hex[:8]}"
    row = (await db.execute(text("""
        INSERT INTO smile_cashpoints(id, title, address, category, lon, lat, verified_today, active, created_at)
        VALUES(:id, :title, :address, :category, :lon, :lat, :verified_today, :active, :created_at)
        RETURNING id, title, address, category, lon, lat, verified_today, active
    """), {
        "id": cp_id,
        "title": title,
        "address": address,
        "category": category,
        "lon": lon,
        "lat": lat,
        "verified_today": verified_today,
        "active": True,
        "created_at": now_param(),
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
        SELECT id, login, name, bonus_adjustment, is_admin, smile_paused, no_pin_limit
        FROM smile_accounts
        ORDER BY created_at ASC, id ASC
    """))).mappings().all()


async def all_payments_for_admin(db):
    return (await db.execute(text("""
        SELECT account_id, id, method, amount, shop, paid_at, pending, refunded, refunded_amount
        FROM smile_payments
        ORDER BY paid_at DESC, id DESC
    """))).mappings().all()


async def all_claims_sums_for_admin(db):
    t_rows = (await db.execute(text("SELECT account_id, SUM(bonus) FROM smile_trial_rewards GROUP BY account_id"))).tuples().all()
    s_rows = (await db.execute(text("SELECT account_id, SUM(bonus) FROM smile_streak_rewards GROUP BY account_id"))).tuples().all()
    totals: dict[str, int] = {}
    for acc, total in [*t_rows, *s_rows]:
        totals[str(acc)] = totals.get(str(acc), 0) + int(total or 0)
    return totals


async def adjust_user_bonus(db, user_id, delta_bonuses: int, reason: str):
    row = (await db.execute(text("""
        UPDATE smile_accounts
        SET bonus_adjustment = bonus_adjustment + :delta
        WHERE id = :uid
        RETURNING id, bonus_adjustment
    """), {"uid": db_uuid(user_id), "delta": delta_bonuses})).mappings().one_or_none()
    if row is None:
        return None
    await add_bonus_ledger(
        db,
        row["id"],
        kind="admin",
        title="Бонусы от СберУлыбки" if delta_bonuses >= 0 else "Списание бонусов",
        subtitle=reason,
        amount=delta_bonuses,
        status="credited",
    )
    return dict(row)


async def insert_custom_payment(db, user_id, operation_id: str, method: str, amount_kopeks: int, shop: str, paid_at: datetime, pending_kopeks: int):
    await db.execute(text("""
        INSERT INTO smile_payments(account_id, id, method, amount, shop, paid_at, pending)
        VALUES(:account, :id, :method, :amount, :shop, :paid_at, :pending)
    """), {
        "account": db_uuid(user_id),
        "id": operation_id,
        "method": method,
        "amount": amount_kopeks,
        "shop": shop,
        "paid_at": db_dt(paid_at),
        "pending": pending_kopeks,
    })


async def toggle_user_admin(db, user_id):
    if IS_SQLITE:
        row = (await db.execute(text("""
            UPDATE smile_accounts SET is_admin = CASE WHEN is_admin = 1 THEN 0 ELSE 1 END
            WHERE id = :uid
            RETURNING id, is_admin
        """), {"uid": db_uuid(user_id)})).mappings().one_or_none()
    else:
        row = (await db.execute(text("""
            UPDATE smile_accounts SET is_admin = NOT is_admin
            WHERE id = :uid
            RETURNING id, is_admin
        """), {"uid": db_uuid(user_id)})).mappings().one_or_none()
    return dict(row) if row else None


async def add_notification(db, account_id, kind: str, title: str, body: str, notif_id: str | None = None):
    nid = notif_id or f"ntf-{uuid4().hex[:16]}"
    await db.execute(text("""
        INSERT INTO smile_notifications(id, account_id, kind, title, body, is_read, created_at)
        VALUES(:id, :account, :kind, :title, :body, :is_read, :created_at)
    """), {
        "id": nid,
        "account": db_uuid(account_id),
        "kind": kind,
        "title": title,
        "body": body,
        "is_read": False,
        "created_at": now_param(),
    })
    return nid


async def unread_notifications(db, account_id):
    return (await db.execute(text("""
        SELECT id, kind, title, body, created_at
        FROM smile_notifications
        WHERE account_id = :account AND is_read = :unread
        ORDER BY created_at DESC, id DESC
        LIMIT 10
    """), {"account": db_uuid(account_id), "unread": False})).mappings().all()


async def mark_notification_read(db, account_id, notif_id: str) -> bool:
    res = await db.execute(text("""
        UPDATE smile_notifications
        SET is_read = :read
        WHERE id = :id AND account_id = :account
        RETURNING id
    """), {"read": True, "id": notif_id, "account": db_uuid(account_id)})
    return res.scalar_one_or_none() is not None


async def create_lucky_draw(
    db,
    winner_account_id,
    winner_name: str,
    payment_id: str,
    shop: str,
    check_amount: int,
    prize_bonuses: int,
    status: str = "frozen",
):
    draw_id = f"draw-{uuid4().hex[:12]}"
    created = now_param()
    await db.execute(text("""
        INSERT INTO smile_lucky_draws(id, winner_account_id, winner_name, payment_id, shop, check_amount, prize_bonuses, status, created_at)
        VALUES(:id, :winner, :wname, :pid, :shop, :chk, :prize, :status, :created)
    """), {
        "id": draw_id,
        "winner": db_uuid(winner_account_id),
        "wname": winner_name,
        "pid": payment_id,
        "shop": shop,
        "chk": check_amount,
        "prize": prize_bonuses,
        "status": status,
        "created": created,
    })
    return {
        "id": draw_id,
        "winner_account_id": str(winner_account_id),
        "winner_name": winner_name,
        "payment_id": payment_id,
        "shop": shop,
        "check_amount": check_amount,
        "prize_bonuses": prize_bonuses,
        "status": status,
        "created_at": created,
    }


async def list_lucky_draws(db, limit: int = 15):
    return (await db.execute(text("""
        SELECT id, winner_account_id, winner_name, payment_id, shop, check_amount, prize_bonuses, status, created_at
        FROM smile_lucky_draws
        ORDER BY created_at DESC, id DESC
        LIMIT :lim
    """), {"lim": limit})).mappings().all()


async def last_lucky_draw(db):
    row = (await db.execute(text("""
        SELECT id, winner_account_id, winner_name, payment_id, shop, check_amount, prize_bonuses, status, created_at
        FROM smile_lucky_draws
        ORDER BY created_at DESC, id DESC
        LIMIT 1
    """))).mappings().one_or_none()
    return dict(row) if row else None


async def set_payment_pending(db, account_id, payment_id: str, pending_kopeks: int):
    await db.execute(text("""
        UPDATE smile_payments
        SET pending = :pending
        WHERE account_id = :acc AND id = :pid
    """), {"pending": pending_kopeks, "acc": db_uuid(account_id), "pid": payment_id})


async def release_payment_pending(db, account_id, payment_id: str):
    acc = db_uuid(account_id)
    row = (await db.execute(text("""
        SELECT pending, shop FROM smile_payments
        WHERE account_id = :acc AND id = :pid
    """), {"acc": acc, "pid": payment_id})).mappings().one_or_none()
    if row is None or int(row["pending"] or 0) <= 0:
        return None
    bonuses = max(1, round(int(row["pending"]) / 100))
    await db.execute(text("""
        UPDATE smile_payments SET pending = 0 WHERE account_id = :acc AND id = :pid
    """), {"acc": acc, "pid": payment_id})
    await db.execute(text("""
        UPDATE smile_accounts SET bonus_adjustment = bonus_adjustment + :bonuses WHERE id = :acc
    """), {"bonuses": bonuses, "acc": acc})
    await db.execute(text("""
        UPDATE smile_lucky_draws SET status = 'credited'
        WHERE winner_account_id = :acc AND payment_id = :pid
    """), {"acc": acc, "pid": payment_id})
    await add_bonus_ledger(
        db,
        account_id,
        kind="lucky_check",
        title="Счастливый чек (разморожено)",
        subtitle=row["shop"],
        amount=bonuses,
        status="credited",
    )
    await add_notification(
        db,
        account_id,
        kind="release",
        title="Бонусы разморожены!",
        body=f"+{bonuses} Спасибо за чек в {fmt_shop(row['shop'])} зачислены на ваш баланс.",
    )
    return {"releasedBonuses": bonuses}


async def refund_payment(db, account_id, payment_id: str, refund_kopeks: int | None):
    acc = db_uuid(account_id)
    row = (await db.execute(text("""
        SELECT id, method, amount, shop, pending, refunded, refunded_amount
        FROM smile_payments
        WHERE account_id = :acc AND id = :pid
    """), {"acc": acc, "pid": payment_id})).mappings().one_or_none()
    if row is None:
        return None
    amount = int(row["amount"])
    pending = int(row["pending"] or 0)
    actual_refund = amount if (refund_kopeks is None or refund_kopeks >= amount) else refund_kopeks
    is_full = actual_refund >= amount
    new_pending = 0 if is_full else round(pending * (amount - actual_refund) / amount)
    clawback_kopeks = pending - new_pending
    clawback_bonuses = round(clawback_kopeks / 100)

    await db.execute(text("""
        UPDATE smile_payments
        SET pending = :pending, refunded = :refunded, refunded_amount = :ref_amt
        WHERE account_id = :acc AND id = :pid
    """), {
        "pending": new_pending,
        "refunded": is_full,
        "ref_amt": actual_refund,
        "acc": acc,
        "pid": payment_id,
    })
    if is_full:
        await db.execute(text("""
            UPDATE smile_lucky_draws SET status = 'refunded'
            WHERE winner_account_id = :acc AND payment_id = :pid
        """), {"acc": acc, "pid": payment_id})
    if clawback_kopeks > 0 or is_full:
        await add_bonus_ledger(
            db,
            account_id,
            kind="refund",
            title="Возврат покупки" if is_full else "Частичный возврат",
            subtitle=f"{row['shop']} · сторно {clawback_bonuses} Спасибо",
            amount=-clawback_bonuses if clawback_bonuses > 0 else 0,
            status="refunded",
        )
    if is_full:
        body = f"Чек {round(actual_refund / 100)} ₽ возвращён. Бонусы, серия и достижения сохранены." + (
            f" Приз {clawback_bonuses} Спасибо отменён." if clawback_bonuses > 0 else ""
        )
    else:
        body = f"Возврат {round(actual_refund / 100)} ₽. Бонусы и серия сохранены." + (
            f" Приз пересчитан: осталось {round(new_pending / 100)} Спасибо." if clawback_kopeks > 0 else ""
        )
    await add_notification(
        db,
        account_id,
        kind="refund_hold",
        title="Возврат оформлен" if is_full else "Частичный возврат",
        body=body,
    )
    return {
        "ok": True,
        "refundedAmount": actual_refund,
        "isFullRefund": is_full,
        "clawbackBonuses": clawback_bonuses,
        "remainingPending": new_pending,
    }
