from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.modules.smile import repository
from app.modules.smile.accounts import initials
from app.modules.smile.schemas import (
    Achievement,
    CashPoint,
    Coupon,
    Dashboard,
    InboxNotification,
    League,
    LuckyDrawItem,
    Notification,
    Payment,
    Profile,
    Reward,
    StreakReward,
    Trial,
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
# id, название, описание, показатель, цель
ACHIEVEMENTS = [
    ("first-smile", "Первая улыбка", "Оплатите покупку улыбкой", "smiles", 1),
    ("ten-smiles", "Улыбка в привычку", "Совершите 10 оплат улыбкой", "smiles", 10),
    ("streak-3", "Три дня подряд", "Платите улыбкой 3 дня подряд", "streak", 3),
    ("streak-7", "Неделя улыбок", "Платите улыбкой 7 дней подряд", "streak", 7),
    ("five-shops", "Исследователь", "Оплатите улыбкой в 5 разных местах", "shops", 5),
    ("challenge", "Покоритель недели", "Получите награды за все испытания недели", "claims", 1),
]
# id: название, описание, ключ конфига, награда по умолчанию
TRIALS = {
    "share": ("Доля улыбок", "Оплатите улыбкой 70% покупок за 7 дней, минимум 5 раз", "trial_share", 50),
    "five-smiles": ("Пять улыбок", "Совершите 5 покупок улыбкой от 150 ₽ за 7 дней", "trial_five", 100),
}
# дней подряд: (ключ конфига, награда по умолчанию)
STREAK_SPECS = [
    (3, "streak_3", 15),
    (10, "streak_10", 40),
    (30, "streak_30", 100),
    (100, "streak_100", 1000),
]
# дней подряд: (множитель шанса «Счастливого чека», шанс в процентах)
STREAK_TIERS = [(3, 2, "1,00%"), (10, 3, "1,50%"), (30, 4, "2,00%"), (100, 5, "2,50%")]
# Купоны партнёров за испытания вместо бонусов Спасибо
TRIAL_COUPONS = {
    "share": {
        "id": "share",
        "shop": "Купер",
        "discount": "−20%",
        "code": "KUPER-SMILE20",
        "terms": "От 1\u00A0000\u00A0₽",
        "partnerKey": "kuper",
    },
    "five-smiles": {
        "id": "five-smiles",
        "shop": "Яндекс Еда",
        "discount": "−15%",
        "code": "EDA-SMILE15",
        "terms": "От 800\u00A0₽",
        "partnerKey": "yandexeda",
    },
}
WEEKLY_COUPON = {
    "id": "weekly-all",
    "shop": "Okko",
    "discount": "Подписка 30 дней",
    "code": "OKKO-SMILE30",
    "terms": "За все испытания недели",
    "partnerKey": "okko",
}
WEEKLY_COUPON_SOURCE = "Все испытания недели"
LEAGUE_REWARD_TIERS = [
    (1, 1, 2000),
    (2, 2, 1200),
    (3, 3, 800),
    (4, 10, 100),
    (11, 20, 70),
    (21, 50, 50),
    (51, 100, 30),
    (101, 10**9, 10),
]
SYNTHETIC_NAMES = [
    "Алексей", "Нина", "Андрей", "Светлана", "Тимур", "Ирина", "Павел",
    "Полина", "Олег", "София", "Сергей", "Ольга", "Виктор", "Вера",
]


def as_dt(value) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=MOSCOW)
    dt = datetime.fromisoformat(str(value))
    return dt if dt.tzinfo else dt.replace(tzinfo=MOSCOW)


def as_date(value) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value)[:10])


def local_day(moment):
    return as_dt(moment).astimezone(MOSCOW).date()


def streak_length(days, today):
    cursor = today if today in days else today - timedelta(days=1)
    streak = 0
    while cursor in days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def best_streak(days):
    return max((streak_length(days, day) for day in days), default=0)


def achievements(rows, claims):
    smiling = [row for row in rows if row["method"] == "smile"]
    stats = {
        "smiles": len(smiling),
        "streak": best_streak({local_day(row["paid_at"]) for row in smiling}),
        "shops": len({row["shop"] for row in smiling}),
        "claims": claims,
    }
    return [
        Achievement(
            id=key,
            title=title,
            description=description,
            target=target,
            progress=min(stats[metric], target),
            earned=stats[metric] >= target,
        )
        for key, title, description, metric, target in ACHIEVEMENTS
    ]


def streak_multiplier(streak: int) -> int:
    for days, multiplier, _ in reversed(STREAK_TIERS):
        if streak >= days:
            return multiplier
    return 1


def smile_retention(payment_days, today, offset):
    """Percentage of mature accounts with a smile payment exactly offset days after their first."""
    eligible = returned = 0
    for days in payment_days:
        target = min(days) + timedelta(days=offset)
        if target <= today:
            eligible += 1
            returned += target in days
    return round(100 * returned / eligible) if eligible else None


def trials(total, smiles, qualified, claimed, config=None):
    share_target = max(5, -(-7 * total // 10))
    progress = {"share": (smiles, share_target), "five-smiles": (qualified, 5)}
    result = []
    for key, (title, description, _cfg_key, _default_bonus) in TRIALS.items():
        value, target = progress[key]
        received = key in claimed
        coupon = TRIAL_COUPONS[key]
        result.append(
            Trial(
                id=key,
                title=title,
                description=description,
                bonus=0,
                target=target,
                progress=min(value, target),
                done=received or value >= target,
                claimed=received,
                couponShop=coupon["shop"],
                couponDiscount=coupon["discount"],
                couponCode=coupon["code"],
                couponTerms=coupon["terms"],
                partnerKey=coupon["partnerKey"],
            )
        )
    return result


def coupons(claimed_trials, challenge_claimed):
    result = []
    for key, (title, *_rest) in TRIALS.items():
        coupon = TRIAL_COUPONS[key]
        result.append(
            Coupon(
                **coupon,
                unlocked=key in claimed_trials,
                sourceTitle=f"Испытание «{title}»",
            )
        )
    result.append(Coupon(**WEEKLY_COUPON, unlocked=bool(challenge_claimed), sourceTitle=WEEKLY_COUPON_SOURCE))
    return result


def streak_rewards(current, best, claimed, config=None):
    return [
        StreakReward(
            days=days,
            bonus=0,
            multiplier=multiplier,
            chancePercent=chance,
            done=best >= days,
            claimed=days in claimed,
            progress=days if best >= days else current,
        )
        for days, multiplier, chance in STREAK_TIERS
    ]


def reward_history(trial_rows, streak_rows, ledger_rows=None):
    rewards = [
        Reward(
            id=f"{as_date(row['week_start'])}-{row['trial']}",
            title=f"Испытание «{TRIALS[row['trial']][0]}»",
            bonus=int(row["bonus"]),
            claimedAt=as_dt(row["claimed_at"]),
        )
        for row in trial_rows
        if int(row["bonus"]) != 0
    ]
    rewards += [
        Reward(
            id=f"streak-{row['days']}",
            title=f"Серия: {row['days']} {'дня' if row['days'] == 3 else 'дней'}",
            bonus=int(row["bonus"]),
            claimedAt=as_dt(row["claimed_at"]),
        )
        for row in streak_rows
        if int(row["bonus"]) != 0
    ]
    for row in ledger_rows or []:
        if row["status"] in ("credited", "refunded") and (int(row["amount"]) != 0 or row["status"] == "refunded"):
            rewards.append(
                Reward(
                    id=str(row["id"]),
                    title=row["title"],
                    bonus=int(row["amount"]),
                    claimedAt=as_dt(row["created_at"]),
                    status="refunded" if row["status"] == "refunded" else "credited",
                )
            )
    return sorted(rewards, key=lambda reward: reward.claimedAt, reverse=True)


def expected_league_reward(rank: int, points: int) -> tuple[int, str | None]:
    if points <= 0 or rank < 1:
        return 0, None
    for low, high, bonus in LEAGUE_REWARD_TIERS:
        if low <= rank <= high:
            formatted = f"{bonus:,}".replace(",", " ")
            return bonus, f"+{formatted} Спасибо"
    return 0, None


def week_key(now):
    today = local_day(now)
    return today - timedelta(days=today.weekday())


async def dashboard(db, account_id, now=None):
    now = now or datetime.now(MOSCOW)
    today = local_day(now)
    cfg = await repository.get_config(db)
    min_check = cfg.get("min_check_kopeks", MIN_PAYMENT)
    rows = await repository.payment_history(db, account_id, now)
    active_rows = [row for row in rows if not row.get("refunded")]
    week = [row for row in active_rows if local_day(row["paid_at"]) >= today - timedelta(days=6)]
    smiling = [row for row in week if row["method"] == "smile"]
    days = {local_day(row["paid_at"]) for row in rows if row["method"] == "smile"}
    eligible = [row for row in smiling if row["amount"] >= min_check]
    qualifying_days = {local_day(row["paid_at"]) for row in eligible}
    rewards = await repository.trial_rewards(db, account_id)
    streak_claims = await repository.streak_rewards(db, account_id)
    ledger_rows = await repository.bonus_ledger(db, account_id)
    meta = await repository.account_meta(db, account_id)
    inbox_rows = await repository.unread_notifications(db, account_id)
    last_draw_row = await repository.last_lucky_draw(db)

    streak = streak_length(days, today)
    wk = week_key(now)
    claimed_trials = {row["trial"] for row in rewards if as_date(row["week_start"]) == wk}
    claimed = await repository.claimed_this_week(db, account_id, wk)
    multiplier = streak_multiplier(streak)

    total_balance = max(
        0,
        sum(int(row["bonus"]) for row in [*rewards, *streak_claims]) + int(meta["bonus_adjustment"]),
    )
    pending_total = sum(int(row["pending"] or 0) for row in active_rows)

    last_draw = (
        LuckyDrawItem(
            id=last_draw_row["id"],
            winnerAccountId=str(last_draw_row["winner_account_id"]),
            winnerName=last_draw_row["winner_name"],
            paymentId=last_draw_row["payment_id"],
            shop=last_draw_row["shop"],
            checkAmount=int(last_draw_row["check_amount"]),
            prizeBonuses=int(last_draw_row["prize_bonuses"]),
            status=last_draw_row["status"],
            createdAt=as_dt(last_draw_row["created_at"]),
        )
        if last_draw_row
        else None
    )

    return Dashboard(
        smiles=len(smiling),
        total=len(week),
        qualified=len(eligible),
        streak=streak,
        percent=round(100 * len(smiling) / len(week)) if week else 0,
        multiplier=multiplier,
        challengeClaimed=claimed,
        trials=trials(len(week), len(smiling), len(eligible), claimed_trials, cfg),
        streakRewards=streak_rewards(streak, best_streak(days), {int(row["days"]) for row in streak_claims}, cfg),
        rewards=reward_history(rewards, streak_claims, ledger_rows),
        coupons=coupons(claimed_trials, claimed),
        balance=total_balance,
        history=[
            Payment(
                id=row["id"],
                shop=row["shop"],
                amount=int(row["amount"]),
                method=row["method"],
                paidAt=as_dt(row["paid_at"]),
                pending=int(row["pending"] or 0),
                refunded=bool(row.get("refunded", False)),
                refundedAmount=int(row.get("refunded_amount") or 0),
            )
            for row in rows[:30]
        ],
        achievements=achievements(rows, await repository.total_claims(db, account_id)),
        inbox=[
            InboxNotification(
                id=row["id"],
                kind=row["kind"],
                title=row["title"],
                body=row["body"],
                createdAt=as_dt(row["created_at"]),
            )
            for row in inbox_rows
        ],
        lastDraw=last_draw,
        pendingBonuses=pending_total,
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
            body="250 ₽ · Кофейня «Север». Серия и прогресс обновлены.",
        )
    return Notification(
        id=operation_id,
        title="Здесь можно улыбкой",
        body="Картой 250 ₽. Улыбкой быстрее: копит серию и шанс на приз.",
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
        if row.get("refunded") or as_dt(row["paid_at"]) < start or row["method"] != "smile" or row["amount"] < min_check:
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
    min_check = cfg.get("min_check_kopeks", MIN_PAYMENT)
    rows_by_account = defaultdict(list)
    for row in await repository.season_payments(db, start, now):
        rows_by_account[str(row["account_id"])].append(row)
    wins = await repository.season_claims(db, start, end)
    status = await dashboard(db, account_id, now)

    accounts = await repository.league_accounts(db)
    sim_count = sum(1 for record in accounts if str(record.get("login") or "").startswith("sim_"))
    synthetic_needed = max(0, 194 - sim_count)

    members = [
        Profile(id=key, name=name, initials=initials_str, color=color, rank=0, points=visits * POINTS)
        for key, name, initials_str, color, visits in DEMO_MEMBERS
    ]
    for index in range(synthetic_needed):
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
    acc_str = str(account_id)
    for record in accounts:
        key = str(record["id"])
        earned = eligible_season_payments(rows_by_account[key], start, min_check=min_check) + wins.get(key, 0)
        name = record["name"]
        is_me = key == acc_str
        members.append(
            Profile(
                id=key,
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
                balance=status.balance if is_me else None,
                isAdmin=bool(record.get("is_admin", False)) if is_me else False,
            )
        )
    members.sort(key=lambda member: (-member.points, member.id))
    for position, member in enumerate(members, 1):
        member.rank = position
        reward_val, reward_label = expected_league_reward(position, member.points)
        member.expectedReward = reward_val
        member.expectedRewardLabel = reward_label
    return League(members=members, size=len(members), endsAt=end)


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
