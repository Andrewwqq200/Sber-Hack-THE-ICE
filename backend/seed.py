import asyncio
import argparse
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from sqlalchemy import text
from db import engine

async def seed(reset=False):
    now = datetime.now(ZoneInfo("Europe/Moscow"))
    async with engine.begin() as conn:
        if reset:
            await conn.execute(text("DELETE FROM smile_payments"))
        for i, (days, method, amount, shop) in enumerate([
            (0,"smile",86822,"Зелёный маркет"), (1,"smile",42000,"Аптека у сквера"),
            (2,"smile",25000,"Кофейня «Север»"), (3,"smile",12000,"Кофе с собой"),
            (4,"smile",36000,"Магазин «Город»"), (5,"card",19000,"Кофейня «Север»"),
            (6,"card",31000,"Зелёный маркет")]):
            await conn.execute(text("""INSERT INTO smile_payments(id,method,amount,shop,paid_at,pending)
                VALUES(:id,:method,:amount,:shop,:paid,:pending) ON CONFLICT DO NOTHING"""),
                dict(id=f"seed-{i}", method=method, amount=amount, shop=shop,
                     paid=now-timedelta(days=days), pending=86822 if i==0 else 0))
    await engine.dispose()
    if reset:
        print("Демоданные сброшены. Обновите «Главную», чтобы увидеть 5 из 7 оплат.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset-demo", action="store_true")
    asyncio.run(seed(parser.parse_args().reset_demo))
