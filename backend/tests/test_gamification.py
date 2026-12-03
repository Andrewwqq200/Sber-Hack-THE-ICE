import os
import sys
import types
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Allow running pure unit tests on hosts where Docker-only deps (asyncpg, pwdlib) aren't installed.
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
    build_achievements,
    build_streak_milestones,
    expected_league_reward,
)


def test_streak_milestones_progression():
    cfg = {"streak_3_bonuses": 3000, "streak_5_bonuses": 2000, "streak_7_bonuses": 4000}
    m = build_streak_milestones(streak=5, claimed={3}, config=cfg)
    by_days = {item.days: item for item in m}

    assert by_days[1].reached and not by_days[1].canClaim
    assert by_days[3].reached and by_days[3].claimed and not by_days[3].canClaim
    assert by_days[5].reached and not by_days[5].claimed and by_days[5].canClaim
    assert by_days[5].rewardBonuses == 2000
    assert not by_days[7].reached and not by_days[7].canClaim
    assert by_days[7].rewardLabel == "+40"


def test_achievements_unlock_and_claims():
    now = datetime.now(MOSCOW)
    rows = [
        {"id": "1", "method": "smile", "amount": 25000, "shop": "Кофейня «Север»", "paid_at": now, "pending": 86822},
        {"id": "2", "method": "smile", "amount": 30000, "shop": "Зелёный маркет", "paid_at": now - timedelta(days=1), "pending": 0},
        {"id": "3", "method": "smile", "amount": 20000, "shop": "Аптека у сквера", "paid_at": now - timedelta(days=2), "pending": 0},
    ]
    achs = {a.code: a for a in build_achievements(rows, streak=3, challenge_claimed=False, claimed_codes={"first_smile"})}

    assert achs["first_smile"].unlocked and achs["first_smile"].claimed
    assert achs["streak_3"].unlocked and not achs["streak_3"].claimed
    assert not achs["streak_5"].unlocked and achs["streak_5"].progress == 3
    assert achs["explorer_3"].unlocked and achs["explorer_3"].progress == 3
    assert achs["lucky_winner"].unlocked
    assert not achs["week_champ"].unlocked


def test_expected_league_rewards():
    assert expected_league_reward(1, 250000) == (125000, "+1 250 Спасибо")
    assert expected_league_reward(2, 250000) == (75000, "+750 Спасибо")
    assert expected_league_reward(3, 250000) == (50000, "+500 Спасибо")
    assert expected_league_reward(7, 250000) == (5000, "+50 Спасибо")
    assert expected_league_reward(11, 250000) == (0, None)


def test_app_routes_and_schemas():
    route_paths = {route.path for route in app.routes}
    expected = {
        "/api/demo/home",
        "/api/demo/payments",
        "/api/demo/challenge/claim",
        "/api/demo/streak/{days}/claim",
        "/api/demo/achievements/{code}/claim",
        "/api/demo/trust",
        "/api/demo/cashpoints",
        "/api/demo/league",
        "/api/demo/profiles/{profile_id}",
        "/api/demo/admin/overview",
        "/api/demo/admin/users",
        "/api/demo/admin/users/{user_id}/bonus",
        "/api/demo/admin/users/{user_id}/payment",
        "/api/demo/admin/users/{user_id}/toggle-admin",
        "/api/demo/admin/cashpoints",
        "/api/demo/admin/cashpoints/{cp_id}",
        "/api/demo/admin/config",
        "/api/demo/admin/reset-demo",
    }
    assert expected.issubset(route_paths)

    d = Dashboard(
        smiles=5, total=7, percent=71, qualified=4, streak=5, multiplier=2,
        shareMet=True, challengeClaimed=False, canClaim=False, history=[],
    )
    assert d.bonusBalance == 0
    assert d.trust.noPinLimit == 1000

    p = Profile(id="1", name="Test", initials="TS", color="#fff", rank=1, points=100)
    assert p.streak is None
    assert p.expectedReward == 0

    lg = League(members=[p], size=1, endsAt=datetime.now(MOSCOW))
    assert lg.prizePool == 250000

    ov = AdminOverview(
        totalUsers=2, totalPayments=7, smilePayments=5, smileSharePercent=71,
        activeStreaks=1, totalBonusBalance=29500, totalPendingBonuses=86822,
        cashpointsCount=6, config={"streak_3_bonuses": 3000},
    )
    assert ov.totalUsers == 2


def test_dashboard_builder_async():
    now = datetime(2026, 12, 2, 12, 0, tzinfo=MOSCOW)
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
        "claimed_this_week": repository.claimed_this_week,
        "account_meta": repository.account_meta,
        "claimed_streaks": repository.claimed_streaks,
        "claimed_achievements": repository.claimed_achievements,
        "bonus_ledger": repository.bonus_ledger,
    }
    try:
        async def _cfg(_db): return dict(repository.DEFAULT_CONFIG)
        async def _hist(_db, _acc, _now): return fixtures
        async def _claimed(_db, _acc, _wk): return False
        async def _meta(_db, _acc): return {"bonus_balance": 24500, "is_admin": True, "no_pin_limit": 1000, "smile_paused": False, "biometrics_enabled": True}
        async def _s_claims(_db, _acc): return set()
        async def _a_claims(_db, _acc): return set()
        async def _ledger(_db, _acc): return []

        repository.get_config = _cfg
        repository.payment_history = _hist
        repository.claimed_this_week = _claimed
        repository.account_meta = _meta
        repository.claimed_streaks = _s_claims
        repository.claimed_achievements = _a_claims
        repository.bonus_ledger = _ledger

        coro = services.dashboard(None, "acc-1", now)
        try:
            while True:
                coro.send(None)
        except StopIteration as stop:
            result = stop.value
        assert isinstance(result, Dashboard)
        assert (result.smiles, result.total, result.qualified, result.percent) == (5, 7, 4, 71)
        assert result.bonusBalance == 24500
        assert result.pendingBonuses == 86822
        assert result.trust.noPinLimit == 1000
        assert any(m.days == 3 and m.canClaim for m in result.streakMilestones)
        assert len(result.achievements) == 6
    finally:
        for k, v in originals.items():
            setattr(repository, k, v)


if __name__ == "__main__":
    test_streak_milestones_progression()
    test_achievements_unlock_and_claims()
    test_expected_league_rewards()
    test_app_routes_and_schemas()
    test_dashboard_builder_async()
    print("ALL_TESTS_OK")
