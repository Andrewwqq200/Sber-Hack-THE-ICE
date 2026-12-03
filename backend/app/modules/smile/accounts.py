from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from app.core.db import IS_SQLITE, engine

try:
    from pwdlib import PasswordHash

    password_hasher = PasswordHash.recommended()
except ImportError:
    from argon2 import PasswordHasher
    from argon2.exceptions import VerifyMismatchError

    class _Argon2Adapter:
        def __init__(self):
            self._ph = PasswordHasher()

        def hash(self, password: str) -> str:
            return self._ph.hash(password)

        def verify(self, password: str, hashed: str) -> bool:
            try:
                return self._ph.verify(hashed, password)
            except (VerifyMismatchError, Exception):
                return False

    password_hasher = _Argon2Adapter()

dummy_password_hash = password_hasher.hash(secrets.token_hex(16))
router = APIRouter(prefix="/api/demo/auth", tags=["Аккаунт"])
bearer = HTTPBearer(auto_error=False)
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]
MARINA = "00000000-0000-4000-8000-000000000001"
ARTEM = "00000000-0000-4000-8000-000000000002"
ADMIN_ID = "00000000-0000-4000-8000-000000000003"


class Login(BaseModel):
    login: str = Field(pattern=r"^[a-zA-Z0-9_]{3,32}$")
    password: str = Field(min_length=8, max_length=96)


class Register(Login):
    name: str = Field(min_length=2, max_length=60)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def initials(name):
    return "".join(part[0].upper() for part in name.split()[:2]) or "?"


def _now_utc():
    now = datetime.now(timezone.utc)
    return now.isoformat() if IS_SQLITE else now


def _expires_utc():
    exp = datetime.now(timezone.utc) + timedelta(days=7)
    return exp.isoformat() if IS_SQLITE else exp


async def get_account(credentials: Credentials):
    if credentials is None or len(credentials.credentials) > 160:
        raise HTTPException(401, "Войдите в аккаунт")
    async with engine.connect() as db:
        account = (await db.execute(text("""
            SELECT a.id, a.name, a.login, a.is_admin FROM smile_sessions s
            JOIN smile_accounts a ON a.id = s.account_id
            WHERE s.token_hash = :key AND s.expires_at > :now
        """), {"key": digest(credentials.credentials), "now": _now_utc()})).mappings().one_or_none()
    if account is None:
        raise HTTPException(401, "Сеанс истёк. Войдите снова.")
    return account


async def require_admin(account=Depends(get_account)):
    if not account.get("is_admin"):
        raise HTTPException(403, "Доступ только для администратора")
    return account


async def create_session(db, account):
    token = secrets.token_urlsafe(32)
    await db.execute(text("""
        INSERT INTO smile_sessions(token_hash, account_id, expires_at)
        VALUES (:key, :account, :expires)
    """), {"key": digest(token), "account": account["id"], "expires": _expires_utc()})
    return {"token": token, "account": public_account(account)}


def public_account(account):
    return {
        "id": str(account["id"]),
        "name": account["name"],
        "initials": initials(account["name"]),
        "color": "#CFE9D3",
        "isAdmin": bool(account.get("is_admin", False)),
    }


@router.post("/signup", status_code=201)
async def sign_up(data: Register):
    name = " ".join(data.name.split())
    if len(name) < 2:
        raise HTTPException(422, "Введите имя")
    hashed = await hash_password(data.password)
    new_id = str(uuid4()) if IS_SQLITE else uuid4()
    async with engine.begin() as db:
        row = (await db.execute(text("""
            INSERT INTO smile_accounts(id, login, name, password_hash)
            VALUES(:id, :login, :name, :password) ON CONFLICT(login) DO NOTHING
            RETURNING id, login, name, is_admin
        """), {"id": new_id, "login": data.login.lower(), "name": name,
               "password": hashed})).mappings().one_or_none()
        if row is None:
            raise HTTPException(409, "Этот логин уже занят")
        return await create_session(db, row)


async def hash_password(password):
    return await run_in_threadpool(password_hasher.hash, password)


@router.post("/login")
async def login(data: Login):
    async with engine.begin() as db:
        row = (await db.execute(text("""
            SELECT id, login, name, password_hash, is_admin FROM smile_accounts WHERE login = :login
        """), {"login": data.login.lower()})).mappings().one_or_none()
        hashed = (row["password_hash"] if row else None) or dummy_password_hash
        valid = await run_in_threadpool(password_hasher.verify, data.password, hashed)
        if not row or not row["password_hash"] or not valid:
            raise HTTPException(401, "Неверный логин или пароль")
        return await create_session(db, row)


@router.get("/me")
async def me(account=Depends(get_account)):
    return public_account(account)


@router.post("/logout", status_code=204)
async def logout(credentials: Credentials):
    if credentials is not None and len(credentials.credentials) <= 160:
        async with engine.begin() as db:
            await db.execute(text("DELETE FROM smile_sessions WHERE token_hash = :key"),
                             {"key": digest(credentials.credentials)})
    return Response(status_code=204)
