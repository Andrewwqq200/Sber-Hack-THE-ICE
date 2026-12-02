from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from app.core.db import engine
from app.modules.smile import repository, services
from app.modules.smile.accounts import get_account
from app.modules.smile.schemas import Dashboard, DemoPayment, League, Profile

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
