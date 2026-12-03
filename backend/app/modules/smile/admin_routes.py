from collections import defaultdict
from datetime import datetime, timedelta
import random
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException

from app.core.db import engine
from app.modules.smile import repository, services
from app.modules.smile.accounts import require_admin
from app.modules.smile.schemas import (
    AdminAdjustBonus,
    AdminAnalytics,
    AdminCashPointCreate,
    AdminCashPointUpdate,
    AdminConfigUpdate,
    AdminDrawRequest,
    AdminNotifyUser,
    AdminOverview,
    AdminPaymentRow,
    AdminRefundRequest,
    AdminRollbackResult,
    AdminSimulateCohortResult,
    AdminSimulatePayment,
    AdminUserRow,
    AnalyticsDailyPoint,
    AnalyticsFunnelStep,
    CashPoint,
    LuckyDrawItem,
)
from seed import reset_demo_data

router = APIRouter(prefix="/api/demo/admin", tags=["Админ-панель"])


@router.get("/overview", response_model=AdminOverview)
async def overview(admin=Depends(require_admin)):
    now = datetime.now(services.MOSCOW)
    today = services.local_day(now)
    async with engine.connect() as db:
        users = await repository.admin_users(db)
        payments = [p for p in await repository.all_payments_for_admin(db) if not p.get("refunded")]
        claim_totals = await repository.all_claims_sums_for_admin(db)
        cps = await repository.list_cashpoints(db, include_inactive=False)
        cfg = await repository.get_config(db)

    days_by_user = defaultdict(set)
    smile_count = 0
    pending_sum = 0
    for p in payments:
        pending_sum += int(p["pending"] or 0)
        if p["method"] == "smile":
            smile_count += 1
            days_by_user[str(p["account_id"])].add(services.local_day(p["paid_at"]))

    active_streaks = sum(
        1 for u in users if services.streak_length(days_by_user[str(u["id"])], today) >= 1
    )
    total_payments = len(payments)
    share = round(100 * smile_count / total_payments) if total_payments else 0
    total_bal = sum(
        max(0, claim_totals.get(str(u["id"]), 0) + int(u["bonus_adjustment"]))
        for u in users
    )

    return AdminOverview(
        totalUsers=len(users),
        totalPayments=total_payments,
        smilePayments=smile_count,
        smileSharePercent=share,
        activeStreaks=active_streaks,
        totalBonusBalance=total_bal,
        totalPendingBonuses=pending_sum,
        cashpointsCount=len(cps),
        config=cfg,
    )


@router.get("/users", response_model=list[AdminUserRow])
async def list_users(admin=Depends(require_admin)):
    now = datetime.now(services.MOSCOW)
    today = services.local_day(now)
    async with engine.connect() as db:
        users = await repository.admin_users(db)
        payments = [p for p in await repository.all_payments_for_admin(db) if not p.get("refunded")]
        claim_totals = await repository.all_claims_sums_for_admin(db)

    by_user = defaultdict(list)
    for p in payments:
        by_user[str(p["account_id"])].append(p)

    rows: list[AdminUserRow] = []
    for u in users:
        uid = str(u["id"])
        user_payments = by_user[uid]
        smile_days = {
            services.local_day(p["paid_at"]) for p in user_payments if p["method"] == "smile"
        }
        bal = max(0, claim_totals.get(uid, 0) + int(u["bonus_adjustment"]))
        rows.append(
            AdminUserRow(
                id=uid,
                login=u["login"],
                name=u["name"],
                balance=bal,
                pendingBonuses=sum(int(p["pending"] or 0) for p in user_payments),
                smilesTotal=sum(1 for p in user_payments if p["method"] == "smile"),
                paymentsTotal=len(user_payments),
                streak=services.streak_length(smile_days, today),
                isAdmin=bool(u["is_admin"]),
                smilePaused=bool(u["smile_paused"]),
                noPinLimit=int(u["no_pin_limit"]),
            )
        )
    return rows


@router.post("/users/{user_id}/bonus")
async def adjust_bonus(user_id: UUID, body: AdminAdjustBonus, admin=Depends(require_admin)):
    async with engine.begin() as db:
        updated = await repository.adjust_user_bonus(
            db, user_id, body.deltaBonuses, body.reason
        )
        if updated is None:
            raise HTTPException(404, "Пользователь не найден")
        return {"id": str(updated["id"]), "bonusAdjustment": int(updated["bonus_adjustment"])}


@router.post("/users/{user_id}/payment")
async def simulate_payment(user_id: UUID, body: AdminSimulatePayment, admin=Depends(require_admin)):
    now = datetime.now(services.MOSCOW)
    paid_at = now - timedelta(days=body.daysAgo)
    amount_kopeks = body.amountRub * 100
    pending_kopeks = min(amount_kopeks, 200000) if (body.luckyWin and body.method == "smile") else 0
    op_id = f"adm-{uuid4().hex[:16]}"
    async with engine.begin() as db:
        users = await repository.admin_users(db)
        user_row = next((u for u in users if str(u["id"]) == str(user_id)), None)
        if user_row is None:
            raise HTTPException(404, "Пользователь не найден")
        cfg = await repository.get_config(db)
        min_check = cfg.get("min_check_kopeks", services.MIN_PAYMENT)
        await repository.insert_custom_payment(
            db,
            user_id,
            op_id,
            body.method,
            amount_kopeks,
            body.shop,
            paid_at,
            pending_kopeks,
        )
        qualified = body.method == "smile" and amount_kopeks >= min_check
        earned_points = services.POINTS if qualified else 0
        if pending_kopeks > 0:
            prize_bonuses = round(pending_kopeks / 100)
            await repository.create_lucky_draw(
                db,
                user_id,
                user_row["name"],
                op_id,
                body.shop,
                amount_kopeks,
                prize_bonuses,
                status="frozen",
            )
            await repository.add_notification(
                db,
                user_id,
                kind="lucky_win",
                title="Счастливый чек!",
                body=f"+{prize_bonuses} Спасибо за чек в {repository.fmt_shop(body.shop)}. Зачислим через 14 дней.",
            )
        elif body.method == "card":
            await repository.add_notification(
                db,
                user_id,
                kind="nudge_card",
                title="Здесь можно улыбкой",
                body=f"Картой {body.amountRub} ₽. Улыбкой быстрее: копит серию и шанс на приз.",
            )
        else:
            note_body = (
                f"{body.amountRub} ₽ · {body.shop}. "
                + (f"+{earned_points} очков лиги, серия обновлена." if qualified else "Серия сохранена.")
            )
            await repository.add_notification(
                db,
                user_id,
                kind="payment_smile",
                title="Оплата улыбкой прошла",
                body=note_body,
            )
    return {"ok": True, "operationId": op_id, "pending": pending_kopeks, "earnedPoints": earned_points}


@router.post("/users/{user_id}/toggle-admin")
async def toggle_admin(user_id: UUID, admin=Depends(require_admin)):
    if str(admin["id"]) == str(user_id):
        raise HTTPException(400, "Нельзя снять права администратора с текущего аккаунта")
    async with engine.begin() as db:
        res = await repository.toggle_user_admin(db, user_id)
        if res is None:
            raise HTTPException(404, "Пользователь не найден")
        return {"id": str(res["id"]), "isAdmin": bool(res["is_admin"])}


@router.get("/cashpoints", response_model=list[CashPoint])
async def admin_cashpoints(admin=Depends(require_admin)):
    async with engine.connect() as db:
        return await services.cashpoints(db, include_inactive=True)


@router.post("/cashpoints", response_model=CashPoint, status_code=201)
async def create_cashpoint(body: AdminCashPointCreate, admin=Depends(require_admin)):
    async with engine.begin() as db:
        cp = await repository.create_cashpoint(
            db, body.title, body.address, body.category, body.lon, body.lat, body.verifiedToday
        )
        return CashPoint(
            id=cp["id"],
            title=cp["title"],
            address=cp["address"],
            category=cp["category"],
            coords=[float(cp["lon"]), float(cp["lat"])],
            verifiedToday=bool(cp["verified_today"]),
            active=bool(cp["active"]),
        )


@router.patch("/cashpoints/{cp_id}", response_model=CashPoint)
async def update_cashpoint(cp_id: str, body: AdminCashPointUpdate, admin=Depends(require_admin)):
    async with engine.begin() as db:
        cp = await repository.update_cashpoint(db, cp_id, body.model_dump())
        if cp is None:
            raise HTTPException(404, "Точка не найдена")
        return CashPoint(
            id=cp["id"],
            title=cp["title"],
            address=cp["address"],
            category=cp["category"],
            coords=[float(cp["lon"]), float(cp["lat"])],
            verifiedToday=bool(cp["verified_today"]),
            active=bool(cp["active"]),
        )


@router.delete("/cashpoints/{cp_id}", status_code=204)
async def remove_cashpoint(cp_id: str, admin=Depends(require_admin)):
    async with engine.begin() as db:
        deleted = await repository.delete_cashpoint(db, cp_id)
        if not deleted:
            raise HTTPException(404, "Точка не найдена")
    return None


@router.patch("/config")
async def update_config(body: AdminConfigUpdate, admin=Depends(require_admin)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    async with engine.begin() as db:
        return await repository.set_config(db, updates)


@router.post("/reset-demo")
async def reset_demo(admin=Depends(require_admin)):
    async with engine.begin() as db:
        await reset_demo_data(db, reset=True)
    return {"ok": True}


@router.post("/simulate-cohort", response_model=AdminSimulateCohortResult)
async def simulate_cohort(admin=Depends(require_admin)):
    async with engine.begin() as db:
        res = await repository.run_simulation_cohort(db, users_count=100, days=30)
    return AdminSimulateCohortResult(**res)


@router.post("/rollback-simulation", response_model=AdminRollbackResult)
async def rollback_simulation(admin=Depends(require_admin)):
    async with engine.begin() as db:
        res = await repository.rollback_simulation_cohort(db)
    return AdminRollbackResult(**res)


@router.get("/payments", response_model=list[AdminPaymentRow])
async def list_payments(admin=Depends(require_admin)):
    async with engine.connect() as db:
        users = {str(u["id"]): u["name"] for u in await repository.admin_users(db)}
        rows = await repository.all_payments_for_admin(db)
    return [
        AdminPaymentRow(
            accountId=str(r["account_id"]),
            userName=users.get(str(r["account_id"]), "Участник"),
            id=r["id"],
            shop=r["shop"],
            amount=int(r["amount"]),
            method=r["method"],
            paidAt=services.as_dt(r["paid_at"]),
            pending=int(r["pending"] or 0),
            refunded=bool(r.get("refunded", False)),
            refundedAmount=int(r.get("refunded_amount") or 0),
        )
        for r in rows[:40]
    ]


@router.get("/lucky-check/draws", response_model=list[LuckyDrawItem])
async def get_lucky_draws(admin=Depends(require_admin)):
    async with engine.connect() as db:
        rows = await repository.list_lucky_draws(db)
    return [
        LuckyDrawItem(
            id=r["id"],
            winnerAccountId=str(r["winner_account_id"]),
            winnerName=r["winner_name"],
            paymentId=r["payment_id"],
            shop=r["shop"],
            checkAmount=int(r["check_amount"]),
            prizeBonuses=int(r["prize_bonuses"]),
            status=r["status"],
            createdAt=services.as_dt(r["created_at"]),
        )
        for r in rows
    ]


@router.post("/lucky-check/draw", response_model=LuckyDrawItem)
async def run_lucky_draw(body: AdminDrawRequest | None = None, admin=Depends(require_admin)):
    target_uid = str(body.userId) if (body and body.userId) else None
    async with engine.begin() as db:
        users = {str(u["id"]): u for u in await repository.admin_users(db)}
        cfg = await repository.get_config(db)
        min_check = cfg.get("min_check_kopeks", services.MIN_PAYMENT)
        payments = await repository.all_payments_for_admin(db)
        candidates = [
            p
            for p in payments
            if p["method"] == "smile"
            and int(p["amount"]) >= min_check
            and not p.get("refunded")
            and int(p["pending"] or 0) == 0
            and (target_uid is None or str(p["account_id"]) == target_uid)
        ]
        if not candidates:
            raise HTTPException(
                409,
                "Нет подходящих оплат улыбкой от 150 ₽ для розыгрыша. Сначала проведите оплату.",
            )
        winner_pay = random.choice(candidates)
        uid = str(winner_pay["account_id"])
        wname = users.get(uid, {}).get("name", "Участник")
        prize_kopeks = min(int(winner_pay["amount"]), 200000)
        prize_bonuses = max(1, round(prize_kopeks / 100))
        await repository.set_payment_pending(db, uid, winner_pay["id"], prize_kopeks)
        draw = await repository.create_lucky_draw(
            db,
            uid,
            wname,
            winner_pay["id"],
            winner_pay["shop"],
            int(winner_pay["amount"]),
            prize_bonuses,
            status="frozen",
        )
        await repository.add_notification(
            db,
            uid,
            kind="lucky_win",
            title="Счастливый чек!",
            body=f"+{prize_bonuses} Спасибо за чек в {repository.fmt_shop(winner_pay['shop'])}. Зачислим через 14 дней.",
        )
    return LuckyDrawItem(
        id=draw["id"],
        winnerAccountId=draw["winner_account_id"],
        winnerName=draw["winner_name"],
        paymentId=draw["payment_id"],
        shop=draw["shop"],
        checkAmount=int(draw["check_amount"]),
        prizeBonuses=int(draw["prize_bonuses"]),
        status=draw["status"],
        createdAt=services.as_dt(draw["created_at"]),
    )


@router.post("/payments/{account_id}/{payment_id}/release")
async def release_payment(account_id: UUID, payment_id: str, admin=Depends(require_admin)):
    async with engine.begin() as db:
        res = await repository.release_payment_pending(db, account_id, payment_id)
        if res is None:
            raise HTTPException(404, "Замороженные бонусы по этому чеку не найдены")
        return res


@router.post("/payments/{account_id}/{payment_id}/refund")
async def refund_payment_endpoint(
    account_id: UUID,
    payment_id: str,
    body: AdminRefundRequest | None = None,
    admin=Depends(require_admin),
):
    refund_kopeks = body.refundRub * 100 if (body and body.refundRub is not None) else None
    async with engine.begin() as db:
        res = await repository.refund_payment(db, account_id, payment_id, refund_kopeks)
        if res is None:
            raise HTTPException(404, "Оплата не найдена")
        return res


@router.post("/users/{user_id}/notify")
async def notify_user(user_id: UUID, body: AdminNotifyUser, admin=Depends(require_admin)):
    async with engine.begin() as db:
        users = await repository.admin_users(db)
        if not any(str(u["id"]) == str(user_id) for u in users):
            raise HTTPException(404, "Пользователь не найден")
        nid = await repository.add_notification(db, user_id, "admin_custom", body.title, body.body)
        return {"ok": True, "id": nid}


@router.get("/analytics", response_model=AdminAnalytics)
async def get_analytics(admin=Depends(require_admin)):
    now = datetime.now(services.MOSCOW)
    today = services.local_day(now)
    async with engine.connect() as db:
        users = await repository.admin_users(db)
        payments = await repository.all_payments_for_admin(db)
        claim_totals = await repository.all_claims_sums_for_admin(db)

    total_users = len(users)
    simulated_users_count = sum(1 for u in users if str(u.get("login") or "").startswith("sim_"))
    active_payments = [p for p in payments if not p.get("refunded")]
    refunded_count = sum(1 for p in payments if p.get("refunded"))

    by_user = defaultdict(list)
    for p in active_payments:
        by_user[str(p["account_id"])].append(p)

    mau = sum(
        1
        for u in users
        if any(services.local_day(p["paid_at"]) >= today - timedelta(days=29) for p in by_user[str(u["id"])])
    )
    retained_7 = sum(
        1
        for u in users
        if len({services.local_day(p["paid_at"]) for p in by_user[str(u["id"])] if services.local_day(p["paid_at"]) >= today - timedelta(days=6)}) >= 2
    )
    retained_30 = sum(
        1
        for u in users
        if sum(1 for p in by_user[str(u["id"])] if p["method"] == "smile" and services.local_day(p["paid_at"]) >= today - timedelta(days=29)) >= 3
    )

    smile_payments = [p for p in active_payments if p["method"] == "smile"]
    smile_share = round(100 * len(smile_payments) / len(active_payments)) if active_payments else 0

    engaged_users = sum(
        1
        for u in users
        if any(a.earned for a in services.achievements(by_user[str(u["id"])], 0))
    )
    users_with_smile = sum(
        1 for u in users if any(p["method"] == "smile" for p in by_user[str(u["id"])])
    )
    users_streak_3 = sum(
        1
        for u in users
        if services.streak_length(
            {services.local_day(p["paid_at"]) for p in by_user[str(u["id"])] if p["method"] == "smile"},
            today,
        )
        >= 3
    )

    frozen_bonuses = round(sum(int(p["pending"] or 0) for p in active_payments) / 100)
    credited_bonuses = sum(
        max(0, claim_totals.get(str(u["id"]), 0) + int(u["bonus_adjustment"]))
        for u in users
    )

    daily_series: list[AnalyticsDailyPoint] = []
    for offset in range(6, -1, -1):
        d = today - timedelta(days=offset)
        day_rows = [p for p in active_payments if services.local_day(p["paid_at"]) == d]
        smiles = sum(1 for p in day_rows if p["method"] == "smile")
        cards = sum(1 for p in day_rows if p["method"] == "card")
        tot_day = smiles + cards
        vol_rub = round(sum(int(p["amount"]) for p in day_rows) / 100)
        daily_series.append(
            AnalyticsDailyPoint(
                day=d.isoformat(),
                label=d.strftime("%d.%m"),
                smileCount=smiles,
                cardCount=cards,
                sharePercent=round(100 * smiles / tot_day) if tot_day else 0,
                volumeRub=vol_rub,
            )
        )

    retention_d7 = round(100 * retained_7 / max(1, mau))
    retention_d30 = round(100 * retained_30 / max(1, mau))
    engagement_pct = round(100 * engaged_users / max(1, total_users))
    gamified_active = round(100 * users_with_smile / max(1, total_users))

    funnel = [
        AnalyticsFunnelStep(label="В приложении / лиге", count=total_users, percent=100 if total_users else 0),
        AnalyticsFunnelStep(label="Платили улыбкой", count=users_with_smile, percent=gamified_active),
        AnalyticsFunnelStep(
            label="Держат серию 3+ дн.",
            count=users_streak_3,
            percent=round(100 * users_streak_3 / max(1, total_users)),
        ),
        AnalyticsFunnelStep(label="С достижениями", count=engaged_users, percent=engagement_pct),
    ]

    return AdminAnalytics(
        mau=mau,
        totalUsers=total_users,
        simulatedUsersCount=simulated_users_count,
        retentionD7=retention_d7,
        retentionD30=retention_d30,
        smileSharePercent=smile_share,
        engagementPercent=engagement_pct,
        baselineActivePercent=6,
        gamifiedActivePercent=gamified_active,
        frozenBonusesTotal=frozen_bonuses,
        creditedBonusesTotal=credited_bonuses,
        refundedCount=refunded_count,
        dailySeries=daily_series,
        funnel=funnel,
    )
