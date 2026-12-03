import os
from sqlalchemy.ext.asyncio import create_async_engine

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://smile_user:smile_password@127.0.0.1:5432/smile_db",
)
IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_async_engine(
    DATABASE_URL,
    pool_pre_ping=not IS_SQLITE,
)
