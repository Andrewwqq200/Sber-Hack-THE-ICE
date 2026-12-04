import asyncio
import atexit
import os
import shutil
import sqlite3
import sys
import tempfile
import time
import types
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="smile_test_"))
_TEST_DB_PATH = _TEST_TMP_DIR / "test_gamification.db"
os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{_TEST_DB_PATH.as_posix()}")


def _cleanup_tmp_db():
    shutil.rmtree(_TEST_TMP_DIR, ignore_errors=True)


atexit.register(_cleanup_tmp_db)

if "pwdlib" not in sys.modules:
    try:
        __import__("pwdlib")
    except ImportError:
        stub = types.ModuleType("pwdlib")

        class _DummyHasher:
            @classmethod
            def recommended(cls):
                return cls()

            def hash(self, p):
                return f"stub:{p}"

            def verify(self, p, h):
                return h == f"stub:{p}"

        stub.PasswordHash = _DummyHasher
        sys.modules["pwdlib"] = stub

from app.main import app  # noqa: E402
from app.modules.smile import repository, services  # noqa: E402
from app.modules.smile.schemas import AdminOverview, Dashboard, League, Profile, TrustUpdate  # noqa: E402
from pydantic import ValidationError  # noqa: E402
from app.modules.smile.services import (  # noqa: E402
    MOSCOW,
    achievements,
    expected_league_reward,
    streak_rewards,
    streak_multiplier,
    trials,
)


def test_streak_and_trials_progression():
    cfg = {"streak_3": 15, "streak_10": 40, "streak_30": 100, "streak_100": 1000, "trial_share": 50, "trial_five": 100}
    sr = {item.days: item for item in streak_rewards(current=5, best=5, claimed={3}, config=cfg)}
    assert sr[3].done and sr[3].claimed and sr[3].bonus == 0
    assert not sr[10].done and sr[10].progress == 5 and sr[10].bonus == 0
    assert [s.days for s in streak_rewards(1, 1, set(), cfg)] == [3, 10, 30, 100]
    assert [sr[d].multiplier for d in (3, 10, 30, 100)] == [2, 3, 4, 5]
    assert [sr[d].chancePercent for d in (3, 10, 30, 100)] == ["1,00%", "1,50%", "2,00%", "2,50%"]
    assert [streak_multiplier(n) for n in (0, 2, 3, 9, 10, 29, 30, 99, 100, 500)] == [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]

    tr = {item.id: item for item in trials(total=7, smiles=5, qualified=5, claimed={"share"}, config=cfg)}
    assert tr["share"].claimed and tr["share"].bonus == 0
    assert tr["five-smiles"].done and not tr["five-smiles"].claimed and tr["five-smiles"].bonus == 0
    assert (tr["share"].couponShop, tr["share"].couponDiscount, tr["share"].couponCode, tr["share"].partnerKey) == (
        "Купер", "−20%", "KUPER-SMILE20", "kuper",
    )
    assert (tr["five-smiles"].couponShop, tr["five-smiles"].couponCode, tr["five-smiles"].partnerKey) == (
        "Яндекс Еда", "EDA-SMILE15", "yandexeda",
    )

    cps = {c.id: c for c in services.coupons({"share"}, False)}
    assert set(cps) == {"share", "five-smiles", "weekly-all"}
    assert cps["share"].unlocked and not cps["five-smiles"].unlocked and not cps["weekly-all"].unlocked
    assert cps["five-smiles"].sourceTitle == "Испытание «Пять улыбок»"
    assert cps["weekly-all"].code == "OKKO-SMILE30" and cps["weekly-all"].sourceTitle == "Все испытания недели"
    assert services.coupons({"share", "five-smiles"}, True)[2].unlocked


def test_reward_history_hides_zero_bonus():
    stamp = datetime(2026, 12, 1, 12, 0, tzinfo=MOSCOW)
    history = services.reward_history(
        [{"week_start": "2026-11-30", "trial": "share", "bonus": 0, "claimed_at": stamp}],
        [{"days": 3, "bonus": 0, "claimed_at": stamp}, {"days": 10, "bonus": 40, "claimed_at": stamp}],
        [{"id": "l1", "status": "refunded", "amount": 0, "title": "Возврат", "created_at": stamp}],
    )
    assert {r.id for r in history} == {"streak-10", "l1"}


def test_notification_texts_are_short():
    for method in ("smile", "card"):
        note = services.payment_notification("op-1", method)
        assert len(note.title) <= 40 and len(note.body) <= 100, (note.title, note.body)


def test_achievements_unlock():
    now = datetime.now(MOSCOW)
    rows = [
        {"id": "1", "method": "smile", "amount": 25000, "shop": "Точка 1", "paid_at": now},
        {"id": "2", "method": "smile", "amount": 30000, "shop": "Точка 2", "paid_at": now - timedelta(days=1)},
        {"id": "3", "method": "smile", "amount": 20000, "shop": "Точка 3", "paid_at": now - timedelta(days=2)},
    ]
    achs = {a.id: a for a in achievements(rows, claims=0)}
    assert achs["first-smile"].earned
    assert achs["streak-3"].earned
    assert not achs["streak-7"].earned and achs["streak-7"].progress == 3
    assert not achs["five-shops"].earned and achs["five-shops"].progress == 3
    assert not achs["challenge"].earned


def test_expected_league_rewards():
    assert expected_league_reward(1, 750) == (2000, "+2 000 Спасибо")
    assert expected_league_reward(2, 650) == (1200, "+1 200 Спасибо")
    assert expected_league_reward(3, 600) == (800, "+800 Спасибо")
    assert expected_league_reward(4, 550) == (600, "+600 Спасибо")
    assert expected_league_reward(5, 500) == (400, "+400 Спасибо")
    assert expected_league_reward(6, 450) == (0, None)
    assert expected_league_reward(1, 0) == (0, None)


def test_smile_retention_uses_mature_accounts_and_the_exact_return_day():
    from app.modules.smile.services import smile_retention

    today = datetime(2026, 12, 4).date()
    d7 = today - timedelta(days=7)
    d8 = today - timedelta(days=8)
    d30 = today - timedelta(days=30)
    accounts = [
        {d7, today},  # Returned exactly on day 7.
        {d8, today},  # Day 8 doesn't count toward day 7.
        {today},  # Too recent to count toward either rate.
        {d30, today},  # Returned exactly on day 30.
    ]
    assert smile_retention(accounts, today, 7) == 33
    assert smile_retention(accounts, today, 30) == 100
    assert smile_retention([{today}], today, 30) is None


def test_app_routes_and_schemas():
    route_paths = set(app.openapi()["paths"])
    expected = {
        "/api/demo/home",
        "/api/demo/payments",
        "/api/demo/trials/{trial_id}/claim",
        "/api/demo/streak/{days}/claim",
        "/api/demo/trust",
        "/api/demo/cashpoints",
        "/api/demo/notifications/{notif_id}/read",
        "/api/demo/league",
        "/api/demo/profiles/{profile_id}",
        "/api/demo/admin/overview",
        "/api/demo/admin/users",
        "/api/demo/admin/users/{user_id}/bonus",
        "/api/demo/admin/users/{user_id}/payment",
        "/api/demo/admin/users/{user_id}/toggle-admin",
        "/api/demo/admin/users/{user_id}/notify",
        "/api/demo/admin/cashpoints",
        "/api/demo/admin/cashpoints/{cp_id}",
        "/api/demo/admin/config",
        "/api/demo/admin/reset-demo",
        "/api/demo/admin/payments",
        "/api/demo/admin/lucky-check/draws",
        "/api/demo/admin/lucky-check/draw",
        "/api/demo/admin/payments/{account_id}/{payment_id}/release",
        "/api/demo/admin/payments/{account_id}/{payment_id}/refund",
        "/api/demo/admin/analytics",
        "/api/demo/admin/simulate-cohort",
        "/api/demo/admin/rollback-simulation",
    }
    assert expected.issubset(route_paths)

    for valid_limit in (0, 100, 1500, 100000):
        assert TrustUpdate(noPinLimit=valid_limit).noPinLimit == valid_limit
    for invalid_limit in (-10, 1, 50, 99, 100001):
        try:
            TrustUpdate(noPinLimit=invalid_limit)
            raise AssertionError(f"Expected ValidationError for {invalid_limit}")
        except ValidationError:
            pass

    d = Dashboard(
        smiles=5, total=7, percent=71, qualified=4, streak=5, multiplier=2,
        challengeClaimed=False, trials=[], streakRewards=[], rewards=[], balance=0,
        history=[], achievements=[],
    )
    assert d.trust.noPinLimit == 1000

    p = Profile(id="1", name="Test", initials="TS", color="#fff", rank=1, points=100)
    assert p.streak is None
    assert p.expectedReward == 0

    lg = League(members=[p], size=1, endsAt=datetime.now(MOSCOW))
    assert lg.size == 1

    ov = AdminOverview(
        totalUsers=2, totalPayments=7, smilePayments=5, smileSharePercent=71,
        activeStreaks=1, totalBonusBalance=165, totalPendingBonuses=86822,
        cashpointsCount=6, config={"streak_3": 15},
    )
    assert ov.totalUsers == 2


def test_dashboard_builder_async():
    now = datetime(2026, 12, 3, 12, 0, tzinfo=MOSCOW)
    fixtures = [
        {"id": f"seed-{i}", "method": m, "amount": a, "shop": s, "paid_at": now - timedelta(days=d), "pending": 86822 if i == 0 else 0}
        for i, (d, m, a, s) in enumerate([
            (0, "smile", 86822, "Зелёный маркет"),
            (1, "smile", 42000, "Аптека у сквера"),
            (2, "smile", 25000, "Кофейня «Север»"),
            (3, "smile", 12000, "Кофе с собой"),
            (4, "smile", 36000, "Магазин «Город»"),
            (5, "card", 19000, "Кофейня «Север»"),
            (6, "card", 31000, "Зелёный маркет"),
        ])
    ]
    originals = {
        "get_config": repository.get_config,
        "payment_history": repository.payment_history,
        "trial_rewards": repository.trial_rewards,
        "streak_rewards": repository.streak_rewards,
        "bonus_ledger": repository.bonus_ledger,
        "account_meta": repository.account_meta,
        "unread_notifications": repository.unread_notifications,
        "last_lucky_draw": repository.last_lucky_draw,
        "claimed_this_week": repository.claimed_this_week,
        "total_claims": repository.total_claims,
    }
    try:
        async def _cfg(_db): return dict(repository.DEFAULT_CONFIG)
        async def _hist(_db, _acc, _now): return fixtures
        async def _trials(_db, _acc): return []
        async def _streaks(_db, _acc): return []
        async def _ledger(_db, _acc): return []
        async def _meta(_db, _acc): return {"bonus_adjustment": 0, "is_admin": True, "no_pin_limit": 1000, "smile_paused": False, "biometrics_enabled": True}
        async def _inbox(_db, _acc): return []
        async def _draw(_db): return None
        async def _claimed(_db, _acc, _wk): return False
        async def _tot(_db, _acc): return 0

        repository.get_config = _cfg
        repository.payment_history = _hist
        repository.trial_rewards = _trials
        repository.streak_rewards = _streaks
        repository.bonus_ledger = _ledger
        repository.account_meta = _meta
        repository.unread_notifications = _inbox
        repository.last_lucky_draw = _draw
        repository.claimed_this_week = _claimed
        repository.total_claims = _tot

        coro = services.dashboard(None, "acc-1", now)
        try:
            while True:
                coro.send(None)
        except StopIteration as stop:
            result = stop.value

        assert isinstance(result, Dashboard)
        assert (result.smiles, result.total, result.qualified, result.percent) == (5, 7, 4, 71)
        assert result.balance == 0
        assert result.pendingBonuses == 86822
        assert len(result.trials) == 2
        assert [s.days for s in result.streakRewards] == [3, 10, 30, 100]
        assert len(result.achievements) == 6
        assert result.streak == 5 and result.multiplier == streak_multiplier(result.streak) == 2
        assert [c.id for c in result.coupons] == ["share", "five-smiles", "weekly-all"]
        assert not any(c.unlocked for c in result.coupons)
        assert all(t.bonus == 0 and t.couponCode for t in result.trials)
        assert all(s.bonus == 0 for s in result.streakRewards)

        # Verify refunded checks are excluded from pending hold and weekly share,
        # while preserving earned achievements and user streak (fair SberSpasibo rule).
        fixtures_with_refund = [
            *fixtures,
            {"id": "ref-1", "method": "smile", "amount": 50000, "shop": "Возвратный", "paid_at": now, "pending": 50000, "refunded": True, "refunded_amount": 50000},
        ]
        async def _hist_ref(_db, _acc, _now): return fixtures_with_refund
        repository.payment_history = _hist_ref
        coro2 = services.dashboard(None, "acc-1", now)
        try:
            while True:
                coro2.send(None)
        except StopIteration as stop:
            res2 = stop.value
        assert (res2.smiles, res2.total, res2.qualified, res2.percent) == (5, 7, 4, 71)
        assert res2.pendingBonuses == 86822
        assert res2.streak == 5 and res2.multiplier == 2
        assert {a.id for a in res2.achievements if a.earned} == {"first-smile", "streak-3", "five-shops"}
        assert any(p.id == "ref-1" and p.refunded for p in res2.history)
    finally:
        for k, v in originals.items():
            setattr(repository, k, v)


def test_fmt_shop_and_real_sqlite_claims():
    assert repository.fmt_shop("Кофейня «Север»") == "Кофейня «Север»"
    assert repository.fmt_shop('Кафе "Луч"') == 'Кафе "Луч"'
    assert repository.fmt_shop("Зелёный маркет") == "«Зелёный маркет»"

    from fastapi.testclient import TestClient
    import dev_server
    from app.core.db import engine

    # Pre-seed legacy tables with CHECK(bonus > 0) to verify automatic SQLite rebuild.
    conn = sqlite3.connect(_TEST_DB_PATH)
    try:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS smile_accounts (
                id text PRIMARY KEY,
                login varchar(32) NOT NULL UNIQUE,
                name varchar(60) NOT NULL,
                password_hash text NOT NULL,
                bonus_adjustment integer NOT NULL DEFAULT 0,
                is_admin integer NOT NULL DEFAULT 0,
                no_pin_limit integer NOT NULL DEFAULT 1000,
                smile_paused integer NOT NULL DEFAULT 0,
                biometrics_enabled integer NOT NULL DEFAULT 1,
                created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS smile_trial_rewards (
                account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
                week_start text NOT NULL,
                trial varchar(32) NOT NULL,
                bonus integer NOT NULL CHECK(bonus > 0),
                claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (account_id, week_start, trial)
            );
            CREATE TABLE IF NOT EXISTS smile_streak_rewards (
                account_id text NOT NULL REFERENCES smile_accounts(id) ON DELETE CASCADE,
                days integer NOT NULL,
                bonus integer NOT NULL CHECK(bonus > 0),
                claimed_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (account_id, days)
            );
        """)
        conn.commit()
    finally:
        conn.close()

    try:
        asyncio.run(dev_server.init_local_db(reset=True))

        conn = sqlite3.connect(_TEST_DB_PATH)
        try:
            schemas = dict(conn.execute(
                "SELECT name, sql FROM sqlite_master WHERE type='table' AND name IN ('smile_trial_rewards', 'smile_streak_rewards')"
            ).fetchall())
        finally:
            conn.close()
        assert "bonus >= 0" in schemas["smile_trial_rewards"] and "bonus > 0" not in schemas["smile_trial_rewards"]
        assert "bonus >= 0" in schemas["smile_streak_rewards"] and "bonus > 0" not in schemas["smile_streak_rewards"]

        with TestClient(app) as client:
            login_res = client.post("/api/demo/auth/login", json={"login": "marina", "password": "demo12345"})
            assert login_res.status_code == 200, login_res.text
            auth_data = login_res.json()
            headers = {"Authorization": f"Bearer {auth_data['token']}"}
            uid = auth_data["account"]["id"]

            trial_res = client.post("/api/demo/trials/share/claim", headers=headers)
            assert trial_res.status_code == 200, trial_res.text
            trial_data = trial_res.json()
            share_coupon = next(c for c in trial_data["coupons"] if c["id"] == "share")
            assert share_coupon["unlocked"] is True
            assert any(n["kind"] == "coupon" for n in trial_data["inbox"])

            streak_res = client.post("/api/demo/streak/3/claim", headers=headers)
            assert streak_res.status_code == 200, streak_res.text
            streak_data = streak_res.json()
            sr3 = next(s for s in streak_data["streakRewards"] if s["days"] == 3)
            assert sr3["claimed"] is True

            pay_res = client.post(
                f"/api/demo/admin/users/{uid}/payment",
                headers=headers,
                json={"amountRub": 300, "method": "smile", "shop": "Кофейня «Север»", "luckyWin": True},
            )
            assert pay_res.status_code == 200, pay_res.text
            op_id = pay_res.json()["operationId"]

            rel_res = client.post(f"/api/demo/admin/payments/{uid}/{op_id}/release", headers=headers)
            assert rel_res.status_code == 200, rel_res.text

            home_res = client.get("/api/demo/home", headers=headers)
            assert home_res.status_code == 200, home_res.text
            inbox = home_res.json()["inbox"]
            lucky_notes = [n for n in inbox if n["kind"] == "lucky_win"]
            release_notes = [n for n in inbox if n["kind"] == "release"]
            assert lucky_notes and release_notes
            for n in [*lucky_notes, *release_notes]:
                assert "««" not in n["body"] and "»»" not in n["body"], n["body"]
                assert "Кофейня «Север»" in n["body"], n["body"]

            # Flexible / disabled payment limit (0 or 100..100000)
            for valid_lim in (0, 100, 1500, 100000):
                tr_res = client.patch("/api/demo/trust", headers=headers, json={"noPinLimit": valid_lim})
                assert tr_res.status_code == 200, tr_res.text
                assert tr_res.json()["noPinLimit"] == valid_lim
            for bad_lim in (50, -10, 100001):
                bad_res = client.patch("/api/demo/trust", headers=headers, json={"noPinLimit": bad_lim})
                assert bad_res.status_code == 422, bad_res.text

            # 100-user 30-day cohort simulation + rollback
            pre_analytics = client.get("/api/demo/admin/analytics", headers=headers).json()
            pre_total = pre_analytics["totalUsers"]
            for point in pre_analytics["dailySeries"]:
                assert (point["sharePercent"] is None) == (point["smileCount"] + point["cardCount"] == 0)
            assert pre_analytics["simulatedUsersCount"] == 0
            pre_league_size = client.get("/api/demo/league", headers=headers).json()["size"]

            t0 = time.perf_counter()
            sim_res = client.post("/api/demo/admin/simulate-cohort", headers=headers)
            sim_elapsed = time.perf_counter() - t0
            assert sim_res.status_code == 200, sim_res.text
            sim_data = sim_res.json()
            assert sim_data["simulatedUsers"] == 100
            assert sim_data["paymentsCreated"] >= 800
            assert sim_data["drawsCreated"] == 8
            assert sim_data["refundsCreated"] == 4
            assert sim_elapsed < 2.0, f"Simulation too slow: {sim_elapsed:.3f}s"

            post_analytics = client.get("/api/demo/admin/analytics", headers=headers).json()
            assert post_analytics["simulatedUsersCount"] == 100
            assert post_analytics["totalUsers"] == pre_total + 100
            assert post_analytics["totalUsers"] >= 100

            sim_league_size = client.get("/api/demo/league", headers=headers).json()["size"]
            assert sim_league_size == pre_league_size, (sim_league_size, pre_league_size)

            # Idempotent re-run
            sim_res2 = client.post("/api/demo/admin/simulate-cohort", headers=headers)
            assert sim_res2.status_code == 200, sim_res2.text
            assert client.get("/api/demo/admin/analytics", headers=headers).json()["totalUsers"] == pre_total + 100

            # Rollback simulation
            rb_res = client.post("/api/demo/admin/rollback-simulation", headers=headers)
            assert rb_res.status_code == 200, rb_res.text
            assert rb_res.json()["removedUsers"] == 100

            restored_analytics = client.get("/api/demo/admin/analytics", headers=headers).json()
            assert restored_analytics["simulatedUsersCount"] == 0
            assert restored_analytics["totalUsers"] == pre_total

            user_logins = {u["login"] for u in client.get("/api/demo/admin/users", headers=headers).json()}
            assert {"marina", "artem", "admin"}.issubset(user_logins)
            assert not any(l.startswith("sim_") for l in user_logins)
    finally:
        asyncio.run(engine.dispose())


if __name__ == "__main__":
    test_streak_and_trials_progression()
    test_reward_history_hides_zero_bonus()
    test_notification_texts_are_short()
    test_achievements_unlock()
    test_expected_league_rewards()
    test_app_routes_and_schemas()
    test_dashboard_builder_async()
    test_fmt_shop_and_real_sqlite_claims()
    print("ALL_TESTS_OK")
