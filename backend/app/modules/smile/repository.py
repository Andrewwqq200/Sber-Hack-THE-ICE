from sqlalchemy import text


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
    return (await db.execute(text("SELECT id, name FROM smile_accounts ORDER BY id"))).mappings().all()
