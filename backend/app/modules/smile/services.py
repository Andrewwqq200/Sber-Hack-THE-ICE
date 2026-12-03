from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.modules.smile import repository
from app.modules.smile.accounts import initials
from app.modules.smile.schemas import (
    Achievement,
    BonusEntry,
    CashPoint,
    Dashboard,
    League,
    Notification,
    Payment,
    Profile,
    StreakMilestone,
    TrustSettings,
)

MOSCOW = ZoneInfo("Europe/Moscow")
MIN_PAYMENT = 15000
POINTS = 50
DEMO_MEMBERS = [
    ("mikhail", "Михаил В.", "МВ", "#CDE9DE", 15),
    ("elena", "Елена С.", "ЕС", "#FBE7C5", 13),
    ("anna", "Анна К.", "АК", "#E1DBF5", 12),
    ("ilya", "Илья Р.", "ИР", "#D7E9FC", 10),
    ("yulia", "Юлия М.", "ЮМ", "#F8E0E2", 9),
]
SYNTHETIC_NAMES = [
    "Алексей", "Нина", "Андрей", "Светлана", "Тимур", "Ирина", "Павел",
    "Полина", "Олег", "София", "Сергей", "Ольга", "Виктор", "Вера",
]


def local_day(moment):
    return moment.astimezone(MOSCOW).date()


def streak_length(days, today):
    cursor = today if today in days else today - timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def week_key(now):
    today = local_day(now)
    return today - timedelta(days=today.weekday())


def format_bonus_short(hundredths: int) -> str:
    if hundredths <= 0:
        return "Старт"
    if hundredths % 100 == 0:
        val = f"{hundredths // 100:,}".replace(",", " ")
    else:
        val = f"{hundredths / 100:,.2f}".replace(",", " ").replace(".", ",")
    return f"+{val}"


def build_streak_milestones(streak: int, claimed: set[int], config: dict[str, int]) -> list[StreakMilestone]:
    r3 = config.get("streak_3_bonuses", 3000)
    r5 = config.get("streak_5_bonuses", 2000)
    r7 = config.get("streak_7_bonuses", 4000)
    specs = [
        (1, "1 дн", 0, "Старт"),
        (3, "3 дн", r3, format_bonus_short(r3)),
        (5, "5 дн", r5, f"{format_bonus_short(r5)} · ×2"),
        (7, "7 дн", r7, format_bonus_short(r7)),
    ]
    milestones: list[StreakMilestone] = []
    for days, label, reward, rlabel in specs:
        reached = streak >= days
        is_claimed = days in claimed
        can_claim = days > 1 and reached and not is_claimed and reward > 0
        milestones.append(
            StreakMilestone(
                days=days,
                label=label,
                rewardBonuses=reward,
                rewardLabel=rlabel,
                reached=reached,
                claimed=is_claimed,
                canClaim=can_claim,
            )
        )
    return milestones


def build_achievements(all_rows, streak: int, challenge_claimed: bool, claimed_codes: set[str]) -> list[Achievement]:
    all_smiles = [r for r in all_rows if r["method"] == "smile"]
    unique_shops = len({r["shop"] for r in all_smiles})
    lucky_wins = sum(1 for r in all_smiles if r.get("pending", 0) > 0)

    specs = [
        ("first_smile", "Первая улыбка", "Оплатите покупку улыбкой", "smile", min(len(all_smiles), 1), 1, 1500),
        ("streak_3", "Разгон 3 дня", "Оплачивайте улыбкой 3 дня подряд", "fire", min(streak, 3), 3, 2000),
        ("streak_5", "Пять дней", "Удержите серию 5 дней подряд", "fire", min(streak, 5), 5, 3500),
        ("week_champ", "Чемпион недели", "Выполните челлендж 7 дней", "trophy", 1 if challenge_claimed else 0, 1, 5000),
        ("explorer_3", "Знаток касс", "Улыбнитесь в 3 разных местах", "bolt", min(unique_shops, 3), 3, 2500),
        ("lucky_winner", "Счастливчик", "Получите Счастливый чек", "gift", min(lucky_wins, 1), 1, 3000),
    ]
    items: list[Achievement] = []
    for code, title, desc, icon, progress, target, reward in specs:
        unlocked = progress >= target
        items.append(
            Achievement(
                code=code,
                title=title,
                description=desc,
                icon=icon,
                progress=progress,
                target=target,
                unlocked=unlocked,
                claimed=code in claimed_codes,
                rewardBonuses=reward,
            )
        )
    return items


def expected_league_reward(rank: int, prize_pool: int) -> tuple[int, str | None]:
    if rank == 1:
        val = round(prize_pool * 0.50)
        return val, f"{format_bonus_short(val)} Спасибо"
    if rank == 2:
        val = round(prize_pool * 0.30)
        return val, f"{format_bonus_short(val)} Спасибо"
    if rank == 3:
        val = round(prize_pool * 0.20)
        return val, f"{format_bonus_short(val)} Спасибо"
    if 4 <= rank <= 10:
        val = 5000
        return val, f"{format_bonus_short(val)} Спасибо"
    return 0, None


async def dashboard(db, account_id, now=None):
    now = now or datetime.now(MOSCOW)
    today = local_day(now)
    cfg = await repository.get_config(db)
    min_check = cfg.get("min_check_kopeks", MIN_PAYMENT)
    rows = await repository.payment_history(db, account_id, now)
    week = [row for row in rows if local_day(row["paid_at"]) >= today - timedelta(days=6)]
    smiling = [row for row in week if row["method"] == "smile"]
    days = {local_day(row["paid_at"]) for row in rows if row["method"] == "smile"}
    eligible = [row for row in smiling if row["amount"] >= min_check]
    qualifying_days = {local_day(row["paid_at"]) for row in eligible}
    share_met = bool(week) and 10 * len(smiling) >= 7 * len(week)
    claimed = await repository.claimed_this_week(db, account_id, week_key(now))
    streak = streak_length(days, today)
    multiplier = 3 if claimed else (2 if streak_length(qualifying_days, today) >= 3 else 1)

    meta = await repository.account_meta(db, account_id)
    s_claims = await repository.claimed_streaks(db, account_id)
    a_claims = await repository.claimed_achievements(db, account_id)
    ledger_rows = await repository.bonus_ledger(db, account_id)
    pending_total = sum(int(row["pending"] or 0) for row in rows)

    return Dashboard(
        smiles=len(smiling),
        total=len(week),
        percent=round(100 * len(smiling) / len(week)) if week else 0,
        qualified=len(eligible),
        streak=streak,
        multiplier=multiplier,
        shareMet=share_met,
        challengeClaimed=claimed,
        canClaim=share_met and len(eligible) >= 5 and not claimed,
        history=[
            Payment(
                id=row["id"],
                shop=row["shop"],
                amount=row["amount"],
                method=row["method"],
                paidAt=row["paid_at"],
                pending=row["pending"],
            )
            for row in rows[:30]
        ],
        bonusBalance=int(meta["bonus_balance"]),
        pendingBonuses=pending_total,
        streakMilestones=build_streak_milestones(streak, s_claims, cfg),
        achievements=build_achievements(rows, streak, claimed, a_claims),
        bonusLedger=[
            BonusEntry(
                id=r["id"],
                kind=r["kind"],
                title=r["title"],
                subtitle=r["subtitle"],
                amount=r["amount"],
                status=r["status"],
                createdAt=r["created_at"],
            )
            for r in ledger_rows
        ],
        trust=TrustSettings(
            noPinLimit=int(meta["no_pin_limit"]),
            smilePaused=bool(meta["smile_paused"]),
            biometricsEnabled=bool(meta["biometrics_enabled"]),
        ),
        isAdmin=bool(meta["is_admin"]),
    )


def payment_notification(operation_id, method):
    if method == "smile":
        return Notification(
            id=operation_id,
            title="Оплата улыбкой прошла",
            body="250 ₽ · Кофейня «Север». Оплата учтена в прогрессе.",
        )
    return Notification(
        id=operation_id,
        title="На этой кассе можно улыбкой",
        body="250 ₽ оплачено картой. В следующий раз попробуйте улыбкой. За эту оплату очки не начислены.",
    )


def season_window(now):
    anchor = date(2026, 11, 23)
    offset = (local_day(now) - anchor).days // 14
    start = datetime.combine(anchor + timedelta(days=offset * 14), time.min, tzinfo=MOSCOW)
    return start, start + timedelta(days=14)


def eligible_season_payments(rows, start, min_check=MIN_PAYMENT):
    daily, by_shop = Counter(), Counter()
    count = 0
    for row in reversed(rows):
        if row["paid_at"] < start or row["method"] != "smile" or row["amount"] < min_check:
            continue
        day = local_day(row["paid_at"])
        key = (day, row["shop"])
        if daily[day] < 3 and by_shop[key] < 2:
            daily[day] += 1
            by_shop[key] += 1
            count += 1
    return count


async def league(db, account_id):
    now = datetime.now(MOSCOW)
    start, end = season_window(now)
    cfg = await repository.get_config(db)
    prize_pool = cfg.get("league_pool_bonuses", 250000)
    min_check = cfg.get("min_check_kopeks", MIN_PAYMENT)

    rows_by_account = defaultdict(list)
    for row in await repository.season_payments(db, start, now):
        rows_by_account[row["account_id"]].append(row)
    wins = await repository.season_claims(db, start, end)
    status = await dashboard(db, account_id, now)

    members = [
        Profile(id=key, name=name, initials=initials_str, color=color, rank=0, points=visits * POINTS)
        for key, name, initials_str, color, visits in DEMO_MEMBERS
    ]
    for index in range(194):
        first_name = SYNTHETIC_NAMES[index % len(SYNTHETIC_NAMES)]
        last_initial = "БВГДЖЗКЛМНОПРС"[index // len(SYNTHETIC_NAMES)]
        members.append(
            Profile(
                id=f"participant-{index + 1}",
                name=f"{first_name} {last_initial}.",
                initials=first_name[0] + last_initial,
                color="#DEEDE5",
                rank=0,
                points=max(0, 400 - (index // 9) * POINTS),
            )
        )
    for record in await repository.league_accounts(db):
        key = record["id"]
        earned = eligible_season_payments(rows_by_account[key], start, min_check=min_check) + wins.get(key, 0)
        name = record["name"]
        is_me = key == account_id
        members.append(
            Profile(
                id=str(key),
                name=name,
                initials=initials(name),
                color="#CFE9D3",
                rank=0,
                points=earned * POINTS,
                isMe=is_me,
                isAccount=True,
                streak=status.streak if is_me else None,
                smiles=status.smiles if is_me else None,
                multiplier=status.multiplier if is_me else None,
                bonusBalance=status.bonusBalance if is_me else None,
                isAdmin=bool(record.get("is_admin", False)) if is_me else False,
            )
        )
    members.sort(key=lambda member: (-member.points, member.id))
    for position, member in enumerate(members, 1):
        member.rank = position
        reward_val, reward_label = expected_league_reward(position, prize_pool)
        member.expectedReward = reward_val
        member.expectedRewardLabel = reward_label

    top_rewards = [round(prize_pool * 0.50), round(prize_pool * 0.30), round(prize_pool * 0.20)]
    return League(members=members, size=len(members), endsAt=end, prizePool=prize_pool, topRewards=top_rewards)


async def cashpoints(db, include_inactive: bool = False) -> list[CashPoint]:
    rows = await repository.list_cashpoints(db, include_inactive=include_inactive)
    return [
        CashPoint(
            id=r["id"],
            title=r["title"],
            address=r["address"],
            category=r["category"],
            coords=[float(r["lon"]), float(r["lat"])],
            verifiedToday=bool(r["verified_today"]),
            active=bool(r["active"]),
        )
        for r in rows
    ]
