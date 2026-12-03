from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

Method = Literal["smile", "card"]
CashCategory = Literal["coffee", "groceries", "pharmacy"]


class DemoPayment(BaseModel):
    operation_id: UUID
    method: Method = "smile"


class Payment(BaseModel):
    id: str
    shop: str
    amount: int
    method: Method
    paidAt: datetime
    pending: int


class Notification(BaseModel):
    id: str
    title: str
    body: str


class StreakMilestone(BaseModel):
    days: int
    label: str
    rewardBonuses: int
    rewardLabel: str
    reached: bool
    claimed: bool
    canClaim: bool


class Achievement(BaseModel):
    code: str
    title: str
    description: str
    icon: str
    progress: int
    target: int
    unlocked: bool
    claimed: bool
    rewardBonuses: int


class BonusEntry(BaseModel):
    id: str
    kind: str
    title: str
    subtitle: str
    amount: int
    status: str
    createdAt: datetime


class TrustSettings(BaseModel):
    noPinLimit: int = 1000
    smilePaused: bool = False
    biometricsEnabled: bool = True


class TrustUpdate(BaseModel):
    noPinLimit: Literal[500, 1000, 2500, 5000] | None = None
    smilePaused: bool | None = None


class Dashboard(BaseModel):
    smiles: int
    total: int
    percent: int
    qualified: int
    streak: int
    multiplier: int
    shareMet: bool
    challengeClaimed: bool
    canClaim: bool
    history: list[Payment]
    notification: Notification | None = None
    bonusBalance: int = 0
    pendingBonuses: int = 0
    streakMilestones: list[StreakMilestone] = Field(default_factory=list)
    achievements: list[Achievement] = Field(default_factory=list)
    bonusLedger: list[BonusEntry] = Field(default_factory=list)
    trust: TrustSettings = Field(default_factory=TrustSettings)
    isAdmin: bool = False


class Profile(BaseModel):
    id: str
    name: str
    initials: str
    color: str
    city: str = "Якутск"
    rank: int
    points: int
    isMe: bool = False
    isAccount: bool = False
    streak: int | None = None
    smiles: int | None = None
    expectedReward: int = 0
    expectedRewardLabel: str | None = None
    multiplier: int | None = None
    bonusBalance: int | None = None
    isAdmin: bool = False


class League(BaseModel):
    members: list[Profile]
    size: int
    endsAt: datetime
    prizePool: int = 250000
    topRewards: list[int] = Field(default_factory=lambda: [125000, 75000, 50000])


class CashPoint(BaseModel):
    id: str
    title: str
    address: str
    category: CashCategory
    coords: list[float]
    verifiedToday: bool
    active: bool = True


class AdminOverview(BaseModel):
    totalUsers: int
    totalPayments: int
    smilePayments: int
    smileSharePercent: int
    activeStreaks: int
    totalBonusBalance: int
    totalPendingBonuses: int
    cashpointsCount: int
    config: dict[str, int]


class AdminUserRow(BaseModel):
    id: str
    login: str
    name: str
    bonusBalance: int
    pendingBonuses: int
    smilesTotal: int
    paymentsTotal: int
    streak: int
    isAdmin: bool
    smilePaused: bool
    noPinLimit: int


class AdminAdjustBonus(BaseModel):
    deltaBonuses: int = Field(ge=-10000, le=10000)
    reason: str = Field(default="Корректировка администратором", min_length=1, max_length=120)


class AdminSimulatePayment(BaseModel):
    method: Method = "smile"
    amountRub: int = Field(default=250, ge=10, le=100000)
    shop: str = Field(default="Кофейня «Север»", min_length=2, max_length=120)
    luckyWin: bool = False
    daysAgo: int = Field(default=0, ge=0, le=30)


class AdminCashPointCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    address: str = Field(min_length=2, max_length=160)
    category: CashCategory = "coffee"
    lon: float = Field(ge=-180, le=180)
    lat: float = Field(ge=-90, le=90)
    verifiedToday: bool = True


class AdminCashPointUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    address: str | None = Field(default=None, min_length=2, max_length=160)
    category: CashCategory | None = None
    verifiedToday: bool | None = None
    active: bool | None = None


class AdminConfigUpdate(BaseModel):
    streak_3_bonuses: int | None = Field(default=None, ge=0, le=50000)
    streak_5_bonuses: int | None = Field(default=None, ge=0, le=50000)
    streak_7_bonuses: int | None = Field(default=None, ge=0, le=50000)
    league_pool_bonuses: int | None = Field(default=None, ge=10000, le=10000000)
    min_check_kopeks: int | None = Field(default=None, ge=1000, le=1000000)
