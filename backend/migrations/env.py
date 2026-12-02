import asyncio
from alembic import context
from app.core.db import engine

def migrate(connection):
    context.configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()

async def main():
    async with engine.connect() as conn:
        await conn.run_sync(migrate)
    await engine.dispose()

asyncio.run(main())
