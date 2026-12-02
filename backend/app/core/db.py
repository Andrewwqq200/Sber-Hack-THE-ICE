import os
from sqlalchemy.ext.asyncio import create_async_engine

engine = create_async_engine(
    os.getenv("DATABASE_URL", "postgresql+asyncpg://smile_user:smile_password@127.0.0.1:5432/smile_db"),
    pool_pre_ping=True,
)
