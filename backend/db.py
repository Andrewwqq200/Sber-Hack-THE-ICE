import os
from sqlalchemy.ext.asyncio import create_async_engine

URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://smile:local-smile-demo@127.0.0.1:55439/postgres")
engine = create_async_engine(URL, pool_pre_ping=True)

