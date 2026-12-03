import os
import sys
import types
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

if "asyncpg" not in sys.modules:
    try:
        __import__("asyncpg")
    except ImportError:
        os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")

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
from app.modules.smile.schemas import AdminOverview, Dashboard, League, Profile  # noqa: E402
from app.modules.smile.services import (  # noqa: E402
    MOSCOW,
    achievements,
    expected_league_reward,
    streak_rewards,
    trials,
)


def test_streak_and_trials_progression():
    cfg = {"streak_3": 15, "streak_10": 40, "streak_30": 100, "streak_100": 1000, "trial_share": 50, "trial_five": 100}
    sr = {item.days: item for item in streak_rewards(current=5, best=5, claimed={3}, config=cfg)}
    assert sr[3].done and sr[3].claimed and sr[3].bonus == 15
    assert not sr[10].done and sr[10].progress == 5 and sr[10].bonus == 40
    assert [s.days for s in streak_rewards(1, 1, set(), cfg)] == [3, 10, 30, 100]

    tr = {item.id: item for item in trials(total=7, smiles=5, qualified=5, claimed={"share"}, config=cfg)}
    assert tr["share"].claimed and tr["share"].bonus == 50
    assert tr["five-smiles"].done and not tr["five-smiles"].claimed and tr["five-smiles"].bonus == 100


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
    assert expected_league_reward(7, 200) == (100, "+100 Спасибо")
    assert expected_league_reward(150, 50) == (10, "+10 Спасибо")
    assert expected_league_reward(1, 0) == (0, None)


def test_app_routes_and_schemas():
    route_paths = {route.path for route in app.routes}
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
    }
    assert expected.issubset(route_paths)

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
        assert res2.streak == 5
        assert {a.id for a in res2.achievements if a.earned} == {"first-smile", "streak-3", "five-shops"}
        assert any(p.id == "ref-1" and p.refunded for p in res2.history)
    finally:
        for k, v in originals.items():
            setattr(repository, k, v)


if __name__ == "__main__":
    test_streak_and_trials_progression()
    test_achievements_unlock()
    test_expected_league_rewards()
    test_app_routes_and_schemas()
    test_dashboard_builder_async()
    print("ALL_TESTS_OK")
