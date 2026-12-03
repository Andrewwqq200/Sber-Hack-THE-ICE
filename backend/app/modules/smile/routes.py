from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from app.core.db import engine
from app.modules.smile import repository, services
from app.modules.smile.accounts import get_account
from app.modules.smile.schemas import CashPoint, Dashboard, DemoPayment, League, Profile, TrustSettings, TrustUpdate

router = APIRouter(prefix="/api/demo", tags=["СберУлыбка"])


@router.get("/home", response_model=Dashboard)
async def home(account=Depends(get_account)):
    async with engine.connect() as db:
        return await services.dashboard(db, account["id"])


@router.post("/payments", response_model=Dashboard)
async def pay(event: DemoPayment, account=Depends(get_account)):
    operation_id = str(event.operation_id)
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        method = await repository.save_payment(db, account_id, operation_id, event.method)
        if method != event.method:
            raise HTTPException(409, "У этой операции уже сохранён другой способ оплаты")
        result = await services.dashboard(db, account_id)
        result.notification = services.payment_notification(operation_id, method)
        return result


@router.post("/challenge/claim", response_model=Dashboard)
async def claim(account=Depends(get_account)):
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        now = datetime.now(services.MOSCOW)
        result = await services.dashboard(db, account_id, now)
        if result.challengeClaimed:
            return result
        if not result.canClaim:
            raise HTTPException(409, "Условия челленджа ещё не выполнены")
        await repository.claim_challenge(db, account_id, services.week_key(now))
        return await services.dashboard(db, account_id, now)


@router.post("/streak/{days}/claim", response_model=Dashboard)
async def claim_streak(days: int, account=Depends(get_account)):
    if days not in (3, 5, 7):
        raise HTTPException(400, "Награда доступна за 3, 5 или 7 дней серии")
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        now = datetime.now(services.MOSCOW)
        current = await services.dashboard(db, account_id, now)
        target = next((m for m in current.streakMilestones if m.days == days), None)
        if target is None:
            raise HTTPException(404, "Этап серии не найден")
        if target.claimed:
            return current
        if not target.reached:
            raise HTTPException(409, f"Нужно накопить серию из {days} дней")
        await repository.claim_streak_reward(
            db, account_id, days, target.rewardBonuses, f"Награда за серию {days} дн."
        )
        return await services.dashboard(db, account_id, now)


@router.post("/achievements/{code}/claim", response_model=Dashboard)
async def claim_achievement(code: str, account=Depends(get_account)):
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        now = datetime.now(services.MOSCOW)
        current = await services.dashboard(db, account_id, now)
        ach = next((item for item in current.achievements if item.code == code), None)
        if ach is None:
            raise HTTPException(404, "Достижение не найдено")
        if ach.claimed:
            return current
        if not ach.unlocked:
            raise HTTPException(409, "Достижение ещё не открыто")
        await repository.claim_achievement_reward(
            db, account_id, code, ach.rewardBonuses, ach.title
        )
        return await services.dashboard(db, account_id, now)


@router.patch("/trust", response_model=TrustSettings)
async def update_trust(body: TrustUpdate, account=Depends(get_account)):
    async with engine.begin() as db:
        meta = await repository.update_trust_settings(
            db, account["id"], body.noPinLimit, body.smilePaused
        )
        return TrustSettings(
            noPinLimit=int(meta["no_pin_limit"]),
            smilePaused=bool(meta["smile_paused"]),
            biometricsEnabled=bool(meta["biometrics_enabled"]),
        )


@router.get("/cashpoints", response_model=list[CashPoint])
async def get_cashpoints(account=Depends(get_account)):
    async with engine.connect() as db:
        return await services.cashpoints(db, include_inactive=False)


@router.get("/league", response_model=League)
async def league(account=Depends(get_account)):
    async with engine.connect() as db:
        return await services.league(db, account["id"])


@router.get("/profiles/{profile_id}", response_model=Profile)
async def profile(profile_id: str, account=Depends(get_account)):
    ranking = await league(account)
    key = str(account["id"]) if profile_id == "me" else profile_id
    member = next((person for person in ranking.members if person.id == key), None)
    if member is None:
        raise HTTPException(404, "Профиль не найден")
    return member
