from datetime import datetime, timedelta, time
from uuid import UUID
from zoneinfo import ZoneInfo
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from db import engine

app = FastAPI(title="СберУлыбка · демо")
app.add_middleware(CORSMiddleware, allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?", allow_methods=["GET","POST"], allow_headers=["Content-Type"])
zone = ZoneInfo("Europe/Moscow")

class DemoPayment(BaseModel):
    operation_id: UUID

@app.get("/health")
async def health():
    async with engine.connect() as db:
        await db.execute(text("SELECT 1"))
    return {"status":"ok"}

async def dashboard(db):
    now = datetime.now(zone)
    today = now.date()
    start = datetime.combine(today-timedelta(days=6), time.min, zone)
    rows = (await db.execute(text("""SELECT * FROM smile_payments WHERE paid_at <= :now
        ORDER BY paid_at DESC,id"""), dict(now=now))).mappings().all()
    week = [r for r in rows if r["paid_at"] >= start]
    smiling = [r for r in week if r["method"]=="smile"]
    days = {r["paid_at"].astimezone(zone).date() for r in rows if r["method"]=="smile"}
    cursor = today if today in days else today-timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    qualified = [r for r in smiling if r["amount"] >= 15000]
    qualifying_days = {r["paid_at"].astimezone(zone).date() for r in qualified}
    end = today if today in qualifying_days else today-timedelta(days=1)
    multiplier = 2 if all(end-timedelta(days=n) in qualifying_days for n in range(3)) else 1
    return dict(smiles=len(smiling),total=len(week),qualified=len(qualified),streak=streak,
                percent=round(100*len(smiling)/len(week)) if week else 0, multiplier=multiplier,
                shareMet=bool(week) and 10*len(smiling)>=7*len(week),
                history=[dict(id=r["id"],shop=r["shop"],amount=r["amount"],method=r["method"],
                              paidAt=r["paid_at"],pending=r["pending"]) for r in rows[:30]])

@app.get("/api/demo/home")
async def home():
    async with engine.connect() as db:
        return await dashboard(db)

@app.post("/api/demo/payments")
async def pay(event: DemoPayment):
    async with engine.begin() as db:
        await db.execute(text("""INSERT INTO smile_payments(id,method,amount,shop,paid_at)
            VALUES(:id,'smile',25000,'Кофейня «Север»',now()) ON CONFLICT DO NOTHING"""),
            {"id":str(event.operation_id)})
        return await dashboard(db)

