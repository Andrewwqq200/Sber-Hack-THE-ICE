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


@router.post("/trials/{trial_id}/claim", response_model=Dashboard)
async def claim(trial_id: str, account=Depends(get_account)):
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        now = datetime.now(services.MOSCOW)
        result = await services.dashboard(db, account_id, now)
        trial = next((item for item in result.trials if item.id == trial_id), None)
        if trial is None:
            raise HTTPException(404, "Испытание не найдено")
        if trial.claimed:
            return result
        if not trial.done:
            raise HTTPException(409, "Условия испытания ещё не выполнены")
        week = services.week_key(now)
        await repository.save_trial_reward(db, account_id, week, trial.id, 0)
        await repository.add_notification(
            db,
            account_id,
            kind="coupon",
            title=f"Купон {trial.couponShop} {trial.couponDiscount}",
            body=f"Код {trial.couponCode} уже в разделе «Бонусы».",
        )
        # За все испытания недели открывается купон Okko и начисляются очки лиги.
        if all(item.claimed for item in result.trials if item.id != trial.id):
            await repository.claim_challenge(db, account_id, week)
        return await services.dashboard(db, account_id, now)


@router.post("/streak/{days}/claim", response_model=Dashboard)
async def claim_streak(days: int, account=Depends(get_account)):
    account_id = account["id"]
    async with engine.begin() as db:
        await repository.lock_demo_account(db, account_id)
        result = await services.dashboard(db, account_id)
        reward = next((item for item in result.streakRewards if item.days == days), None)
        if reward is None:
            raise HTTPException(404, "Награда не найдена")
        if reward.claimed:
            return result
        if not reward.done:
            raise HTTPException(409, "Серия ещё не набрана")
        await repository.save_streak_reward(db, account_id, days, 0)
        return await services.dashboard(db, account_id)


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


@router.post("/notifications/{notif_id}/read", status_code=204)
async def read_notification(notif_id: str, account=Depends(get_account)):
    async with engine.begin() as db:
        await repository.mark_notification_read(db, account["id"], notif_id)
    return None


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
