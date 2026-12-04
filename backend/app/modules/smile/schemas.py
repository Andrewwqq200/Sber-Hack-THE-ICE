from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

Method = Literal["smile", "card"]
CashCategory = Literal[
    "coffee", "groceries", "pharmacy", "restaurant", "supermarket", "beauty", "fitness"
]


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
    refunded: bool = False
    refundedAmount: int = 0


class Notification(BaseModel):
    id: str
    title: str
    body: str


class InboxNotification(BaseModel):
    id: str
    kind: str
    title: str
    body: str
    createdAt: datetime


class LuckyDrawItem(BaseModel):
    id: str
    winnerAccountId: str
    winnerName: str
    paymentId: str
    shop: str
    checkAmount: int
    prizeBonuses: int
    status: str
    createdAt: datetime


class Achievement(BaseModel):
    id: str
    title: str
    description: str
    progress: int
    target: int
    earned: bool


class Trial(BaseModel):
    id: str
    title: str
    description: str
    progress: int
    target: int
    bonus: int = 0
    done: bool
    claimed: bool
    couponShop: str = ""
    couponDiscount: str = ""
    couponCode: str = ""
    couponTerms: str = ""
    partnerKey: str = ""


class Coupon(BaseModel):
    id: str
    code: str
    shop: str
    discount: str
    terms: str
    partnerKey: str
    unlocked: bool
    sourceTitle: str


class StreakReward(BaseModel):
    days: int
    progress: int
    bonus: int = 0
    done: bool
    claimed: bool
    multiplier: int = 1
    chancePercent: str = "0,50%"


class Reward(BaseModel):
    id: str
    title: str
    bonus: int
    claimedAt: datetime
    status: Literal["credited", "frozen", "refunded"] = "credited"


class TrustSettings(BaseModel):
    noPinLimit: int = 1000
    smilePaused: bool = False
    biometricsEnabled: bool = True


class TrustUpdate(BaseModel):
    noPinLimit: int | None = None
    smilePaused: bool | None = None

    @field_validator("noPinLimit")
    @classmethod
    def validate_no_pin_limit(cls, value: int | None) -> int | None:
        if value is None:
            return None
        if value == 0 or 100 <= value <= 100000:
            return value
        raise ValueError("Лимит без PIN должен быть 0 (без лимита) или от 100 до 100 000 ₽")


class Dashboard(BaseModel):
    smiles: int
    total: int
    percent: int
    qualified: int
    streak: int
    multiplier: int
    challengeClaimed: bool
    trials: list[Trial]
    streakRewards: list[StreakReward]
    rewards: list[Reward]
    coupons: list[Coupon] = Field(default_factory=list)
    balance: int
    history: list[Payment]
    achievements: list[Achievement]
    notification: Notification | None = None
    inbox: list[InboxNotification] = Field(default_factory=list)
    lastDraw: LuckyDrawItem | None = None
    pendingBonuses: int = 0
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
    balance: int | None = None
    isAdmin: bool = False


class League(BaseModel):
    members: list[Profile]
    size: int
    endsAt: datetime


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
    balance: int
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
    streak_3: int | None = Field(default=None, ge=0, le=50000)
    streak_10: int | None = Field(default=None, ge=0, le=50000)
    streak_30: int | None = Field(default=None, ge=0, le=50000)
    streak_100: int | None = Field(default=None, ge=0, le=50000)
    trial_share: int | None = Field(default=None, ge=0, le=50000)
    trial_five: int | None = Field(default=None, ge=0, le=50000)
    min_check_kopeks: int | None = Field(default=None, ge=1000, le=1000000)


class AdminPaymentRow(BaseModel):
    accountId: str
    userName: str
    id: str
    shop: str
    amount: int
    method: Method
    paidAt: datetime
    pending: int
    refunded: bool = False
    refundedAmount: int = 0


class AdminDrawRequest(BaseModel):
    userId: UUID | None = None


class AdminRefundRequest(BaseModel):
    refundRub: int | None = Field(default=None, ge=1, le=100000)


class AdminNotifyUser(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    body: str = Field(min_length=2, max_length=400)


class AnalyticsDailyPoint(BaseModel):
    day: str
    label: str
    smileCount: int
    cardCount: int
    sharePercent: int | None
    volumeRub: int


class AnalyticsFunnelStep(BaseModel):
    label: str
    count: int
    percent: int


class AdminAnalytics(BaseModel):
    mau: int
    totalUsers: int
    simulatedUsersCount: int = 0
    retentionD7: int | None
    retentionD30: int | None
    smileSharePercent: int
    engagementPercent: int
    baselineActivePercent: int
    gamifiedActivePercent: int
    frozenBonusesTotal: int
    creditedBonusesTotal: int
    refundedCount: int
    dailySeries: list[AnalyticsDailyPoint]
    funnel: list[AnalyticsFunnelStep]


class AdminSimulateCohortResult(BaseModel):
    simulatedUsers: int
    paymentsCreated: int
    drawsCreated: int
    refundsCreated: int
    message: str


class AdminRollbackResult(BaseModel):
    removedUsers: int
    message: str
