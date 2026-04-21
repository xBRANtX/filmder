from pydantic import BaseModel, EmailStr, Field, field_validator
from datetime import date, datetime
from typing import List, Literal, Optional
from fastapi import Form
import re

# --- Базовые схемы ---

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]+$")

class UserBase(BaseModel):
    # Базовая схема пользователя с основными полями
    username: str = Field(..., min_length=3, max_length=16)
    email: EmailStr
    born_date: date

    display_name: Optional[str] = Field(None, max_length=64)
    avatar_url: Optional[str] = None
    banner_url: Optional[str] = None
    status: Optional[str] = None
    last_seen: Optional[datetime] = None
    

    @field_validator("username")
    @classmethod
    def username_ascii_only(cls, v: str) -> str:
        if not USERNAME_RE.fullmatch(v):
            raise ValueError("Username must contain only ASCII letters, digits, underscores, or hyphens")
        return v

# --- Схемы для эндпоинтов ---

class UserCreate(UserBase):
    # Схема для регистрации нового пользователя
    username: str = Field(..., min_length=3, max_length=16)
    email: EmailStr
    password: str = Field(..., min_length=6)
    password_confirm: str
    born_date: date

class UserLogin(BaseModel):
    # Схема для входа пользователя
    username_or_email: str
    password: str

# --- Схемы для ответов ---

class Token(BaseModel):
    # Схема для ответа с JWT токеном
    access_token: str
    token_type: str

class TokenData(BaseModel):
    # Схема данных, закодированных в JWT
    username: str | None = None

class UserInfo(UserBase):
    # Схема для отображения публичной информации о пользователе
    id: int

    class Config:
        from_attributes = True

class LogoutResponse(BaseModel):
    message: str

# --- Схемы для ФИЛЬМОВ ---

class MovieBase(BaseModel):
    title: str
    overview: str
    release_year: int
    country: str
    kp_rating: float
    imdb_rating: float
    main_actor: str
    poster_url: str
    adult: bool
    director: str

class MovieCreate(MovieBase):
    pass

class GenreResponse(BaseModel):
    id: int
    genre: str
    
    class Config:
        from_attributes = True

class MovieResponse(MovieBase):
    id: int
    title: str
    overview: str
    release_year: int
    country: str
    kp_rating: float
    imdb_rating: float
    main_actor: str
    poster_url: str
    adult: bool
    director: str
    genres: List[GenreResponse] = []

    class Config:
        from_attributes = True

class RecommendRequest(BaseModel):
    liked: List[int]
    disliked: List[int] = []
    k: int = 10

class RecommendResponse(BaseModel):
    recommendations: List[int]

class FeedbackPayload(BaseModel):
    """Схема для входящих данных о фидбэке."""
    type: Literal['like', 'dislike', 'skip'] = Field(
        ..., 
        description="Тип обратной связи: 'like', 'dislike', или 'skip'."
    )

class RatingUpdateResult(BaseModel):
    """Схема для ответа после обработки фидбэка."""
    movie_id: int
    user_id: int
    status: str

# --- Схемы для ПОЛЬЗОВАТЕЛЕЙ и ДРУЗЕЙ ---

class UserSearchResponse(BaseModel):
    """Схема для поиска пользователей"""
    id: int
    username: str
    created_at: datetime

    class Config:
        from_attributes = True

class ProfileMovieResponse(MovieResponse):
    created_at: datetime | None = None

class UserProfileResponse(BaseModel):
    """Схема для профиля пользователя"""
    id: int
    username: str
    created_at: datetime
    liked_movies: List[ProfileMovieResponse]
    disliked_movies: List[ProfileMovieResponse]
    friends_count: int
    are_friends: bool
    pending_request: int | None = None
    is_sender: bool | None = None

    class Config:
        from_attributes = True

class NotificationResponse(BaseModel):
    """Схема для уведомлений"""
    id: int
    user_id: int
    type: str
    message: str
    related_user_id: int | None = None
    friend_request_id: int | None = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class SwipeRoomJoinRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=12)


class SwipeRoomParticipantResponse(BaseModel):
    user_id: int
    username: str
    is_host: bool
    connected: bool
    progress: int
    swipes_count: int


class SwipeRoomEventResponse(BaseModel):
    type: str
    user_id: int | None = None
    username: str | None = None
    movie_id: int | None = None
    reaction: Literal["like", "dislike", "skip"] | None = None
    created_at: datetime


class SwipeRoomResponse(BaseModel):
    code: str
    host_id: int
    movie_ids: List[int]
    participants: List[SwipeRoomParticipantResponse]
    match_movie_ids: List[int]
    recent_events: List[SwipeRoomEventResponse]
