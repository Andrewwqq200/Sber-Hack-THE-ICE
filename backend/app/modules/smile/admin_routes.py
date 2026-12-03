from collections import defaultdict
from datetime import datetime, timedelta
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException

from app.core.db import engine
from app.modules.smile import repository, services
from app.modules.smile.accounts import require_admin
from app.modules.smile.schemas import (
    AdminAdjustBonus,
    AdminCashPointCreate,
    AdminCashPointUpdate,
    AdminConfigUpdate,
    AdminOverview,
    AdminSimulatePayment,
    AdminUserRow,
    CashPoint,
)
from seed import reset_demo_data

router = APIRouter(prefix="/api/demo/admin", tags=["Админ-панель"])


@router.get("/overview", response_model=AdminOverview)
async def overview(admin=Depends(require_admin)):
    now = datetime.now(services.MOSCOW)
    today = services.local_day(now)
    async with engine.connect() as db:
        users = await repository.admin_users(db)
        payments = await repository.all_payments_for_admin(db)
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
        payments = await repository.all_payments_for_admin(db)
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
        if not any(str(u["id"]) == str(user_id) for u in users):
            raise HTTPException(404, "Пользователь не найден")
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
    return {"ok": True, "operationId": op_id, "pending": pending_kopeks}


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
