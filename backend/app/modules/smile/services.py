from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.modules.smile import repository
from app.modules.smile.accounts import initials
from app.modules.smile.schemas import Achievement, Dashboard, League, Notification, Payment, Profile, Reward, StreakReward, Trial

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
# id: название, описание, награда в бонусах «Спасибо»
TRIALS = {
    "share": ("Доля улыбок", "Оплатите улыбкой 70% покупок за 7 дней, минимум 5 раз", 50),
    "five-smiles": ("Пять улыбок", "Совершите 5 покупок улыбкой от 150 ₽ за 7 дней", 100),
}
# дней подряд: награда в бонусах «Спасибо», выдаётся один раз
STREAK_REWARDS = {3: 15, 10: 40, 30: 100, 100: 1000}
SYNTHETIC_NAMES = ["Алексей", "Нина", "Андрей", "Светлана", "Тимур", "Ирина", "Павел",
                   "Полина", "Олег", "София", "Сергей", "Ольга", "Виктор", "Вера"]


def local_day(moment):
    return moment.astimezone(MOSCOW).date()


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
    # Показатели за всё время не убывают, поэтому полученное достижение не пропадает.
    stats = {
        "smiles": len(smiling),
        "streak": best_streak({local_day(row["paid_at"]) for row in smiling}),
        "shops": len({row["shop"] for row in smiling}),
        "claims": claims,
    }
    return [
        Achievement(id=key, title=title, description=description, target=target,
            progress=min(stats[metric], target), earned=stats[metric] >= target)
        for key, title, description, metric, target in ACHIEVEMENTS
    ]


def trials(total, smiles, qualified, claimed):
    share_target = max(5, -(-7 * total // 10))
    progress = {"share": (smiles, share_target), "five-smiles": (qualified, 5)}
    result = []
    for key, (title, description, bonus) in TRIALS.items():
        value, target = progress[key]
        received = key in claimed
        result.append(Trial(id=key, title=title, description=description, bonus=bonus, target=target,
            progress=min(value, target), done=received or value >= target, claimed=received))
    return result


def streak_rewards(current, best, claimed):
    # Достигнутая награда остаётся доступной, даже если серия потом прервалась.
    return [
        StreakReward(days=days, bonus=bonus, done=best >= days, claimed=days in claimed,
            progress=days if best >= days else current)
        for days, bonus in STREAK_REWARDS.items()
    ]


def reward_history(trial_rows, streak_rows):
    rewards = [Reward(id=f"{row['week_start']}-{row['trial']}", title=f"Испытание «{TRIALS[row['trial']][0]}»",
        bonus=row["bonus"], claimedAt=row["claimed_at"]) for row in trial_rows]
    rewards += [Reward(id=f"streak-{row['days']}", title=f"Серия: {row['days']} {'дня' if row['days'] == 3 else 'дней'}",
        bonus=row["bonus"], claimedAt=row["claimed_at"]) for row in streak_rows]
    return sorted(rewards, key=lambda reward: reward.claimedAt, reverse=True)


def week_key(now):
    today = local_day(now)
    return today - timedelta(days=today.weekday())


async def dashboard(db, account_id, now=None):
    now = now or datetime.now(MOSCOW)
    today = local_day(now)
    rows = await repository.payment_history(db, account_id, now)
    week = [row for row in rows if local_day(row["paid_at"]) >= today - timedelta(days=6)]
    smiling = [row for row in week if row["method"] == "smile"]
    days = {local_day(row["paid_at"]) for row in rows if row["method"] == "smile"}
    eligible = [row for row in smiling if row["amount"] >= MIN_PAYMENT]
    qualifying_days = {local_day(row["paid_at"]) for row in eligible}
    rewards = await repository.trial_rewards(db, account_id)
    streak_claims = await repository.streak_rewards(db, account_id)
    streak = streak_length(days, today)
    claimed_trials = {row["trial"] for row in rewards if row["week_start"] == week_key(now)}
    claimed = await repository.claimed_this_week(db, account_id, week_key(now))
    multiplier = 3 if claimed else (2 if streak_length(qualifying_days, today) >= 3 else 1)
    return Dashboard(
        smiles=len(smiling), total=len(week), qualified=len(eligible), streak=streak,
        percent=round(100 * len(smiling) / len(week)) if week else 0, multiplier=multiplier,
        challengeClaimed=claimed, trials=trials(len(week), len(smiling), len(eligible), claimed_trials),
        streakRewards=streak_rewards(streak, best_streak(days), {row["days"] for row in streak_claims}),
        rewards=reward_history(rewards, streak_claims),
        balance=sum(row["bonus"] for row in [*rewards, *streak_claims]),
        history=[Payment(id=row["id"], shop=row["shop"], amount=row["amount"], method=row["method"],
        paidAt=row["paid_at"], pending=row["pending"]) for row in rows[:30]],
        achievements=achievements(rows, await repository.total_claims(db, account_id)),
    )


def payment_notification(operation_id, method):
    if method == "smile":
        return Notification(id=operation_id, title="Оплата улыбкой прошла",
        body="250 ₽ · Кофейня «Север». Оплата учтена в прогрессе.")
    return Notification(id=operation_id, title="На этой кассе можно улыбкой",
    body="250 ₽ оплачено картой. В следующий раз попробуйте улыбкой. За эту оплату очки не начислены.")


def season_window(now):
    anchor = date(2026, 11, 23)
    offset = (local_day(now) - anchor).days // 14
    start = datetime.combine(anchor + timedelta(days=offset * 14), time.min, tzinfo=MOSCOW)
    return start, start + timedelta(days=14)


def eligible_season_payments(rows, start):
    daily, by_shop = Counter(), Counter()
    count = 0
    for row in reversed(rows):
        if row["paid_at"] < start or row["method"] != "smile" or row["amount"] < MIN_PAYMENT:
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
    rows_by_account = defaultdict(list)
    for row in await repository.season_payments(db, start, now):
        rows_by_account[row["account_id"]].append(row)
    wins = await repository.season_claims(db, start, end)
    status = await dashboard(db, account_id, now)
    members = [
        Profile(id=key, name=name, initials=initials, color=color, rank=0, points=visits * POINTS)
        for key, name, initials, color, visits in DEMO_MEMBERS
    ]
    for index in range(194):
        first_name = SYNTHETIC_NAMES[index % len(SYNTHETIC_NAMES)]
        last_initial = "БВГДЖЗКЛМНОПРС"[index // len(SYNTHETIC_NAMES)]
        members.append(Profile(id=f"participant-{index + 1}", name=f"{first_name} {last_initial}.",
            initials=first_name[0] + last_initial, color="#DEEDE5", rank=0,
            points=max(0, 400 - (index // 9) * POINTS)))
    for record in await repository.league_accounts(db):
        key = record["id"]
        earned = eligible_season_payments(rows_by_account[key], start) + wins.get(key, 0)
        name = record["name"]
        members.append(Profile(id=str(key), name=name, initials=initials(name), color="#CFE9D3", rank=0,
            points=earned * POINTS, isMe=key == account_id, isAccount=True,
            streak=status.streak if key == account_id else None,
            smiles=status.smiles if key == account_id else None))
    members.sort(key=lambda member: (-member.points, member.id))
    for position, member in enumerate(members, 1):
        member.rank = position
    return League(members=members, size=len(members), endsAt=end)
