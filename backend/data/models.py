from sqlalchemy import Column, Index, Integer, String, Date, DateTime, Enum, Float, Boolean, ForeignKey, Text, Table
import enum
from sqlalchemy.sql import func
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

Base = declarative_base()

movie_genres_association = Table(
    'movie_genres',
    Base.metadata,
    Column('movie_id', Integer, ForeignKey('movies.id', ondelete='CASCADE'), primary_key=True),
    Column('genre_id', Integer, ForeignKey('genres.id', ondelete='CASCADE'), primary_key=True)
)

class UserRole(str, enum.Enum):
    default = "default"
    mod = "mod"
    admin = "admin"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    born_date = Column(Date, nullable=False)
    role = Column(
        Enum(UserRole, name = "user_role", create_type=False), 
        nullable=False,
        default=UserRole.default
    )
    display_name = Column(String(64), nullable=True) # Пока хз тру или фолс
    avatar_url = Column(String, nullable=True)
    banner_url = Column(String, nullable=True)
    status = Column(String, nullable=True)  # online, offline, away, etc.
    last_seen = Column(DateTime, nullable=True)

class UserMovieEvent(Base):
    __tablename__ = "user_movie_events"
    __table_args__ = (
        Index("ix_user_movie_events_user_created", "user_id", "created_at"),
        Index("ix_user_movie_events_user_movie", "user_id", "movie_id"),
        Index("ix_user_movie_events_type", "event_type"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    movie_id = Column(Integer, ForeignKey("movies.id", ondelete="CASCADE"), nullable=False)
    event_type = Column(String(32), nullable=False)      # like, dislike, skip, details_open, room_like ...
    event_weight = Column(Float, nullable=False, default=0.0)
    source = Column(String(32), nullable=True)           # dashboard, details, swipe_room
    room_code = Column(String(16), nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

class Genre(Base):
    __tablename__ = "genres"
    
    id = Column(Integer, primary_key=True, index=True)
    genre = Column(String(20), unique=True, nullable=False)

class Movie(Base):
    __tablename__ = "movies"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    overview = Column(String)
    release_year = Column(Integer)
    country = Column(String)
    kp_rating = Column(Float)
    imdb_rating = Column(Float)
    main_actor = Column(String)
    poster_url = Column(String)
    adult = Column(Boolean, default=False)
    director = Column(String)
    
    genres = relationship("Genre", secondary=movie_genres_association, backref="movies")

class Rating(Base):
    __tablename__ = "ratings"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    movie_id = Column(Integer, ForeignKey("movies.id", ondelete="CASCADE"), nullable=False)
    rating = Column(Boolean, nullable=False)  # True for like, False for dislike
    created_at = Column(DateTime, server_default=func.now())

class FriendRequest(Base):
    __tablename__ = "friend_requests"
    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status = Column(String, default="pending")  # pending, accepted, rejected
    created_at = Column(DateTime, server_default=func.now())

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type = Column(String, nullable=False)  # friend_request, friend_accepted, etc.
    message = Column(Text, nullable=False)
    related_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    friend_request_id = Column(Integer, ForeignKey("friend_requests.id", ondelete="CASCADE"), nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())

