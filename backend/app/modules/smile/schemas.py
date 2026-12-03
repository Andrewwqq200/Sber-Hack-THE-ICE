from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

Method = Literal["smile", "card"]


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
    bonus: int
    done: bool
    claimed: bool


class StreakReward(BaseModel):
    days: int
    progress: int
    bonus: int
    done: bool
    claimed: bool


class Reward(BaseModel):
    id: str
    title: str
    bonus: int
    claimedAt: datetime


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
    balance: int
    history: list[Payment]
    achievements: list[Achievement]
    notification: Notification | None = None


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


class League(BaseModel):
    members: list[Profile]
    size: int
    endsAt: datetime
