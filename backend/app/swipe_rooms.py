from __future__ import annotations

import asyncio
import random
import string
from dataclasses import dataclass, field
from datetime import datetime, timezone

from fastapi import HTTPException, WebSocket, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from data.models import Movie, User


ROOM_CAPACITY = 2
ROOM_CODE_LENGTH = 6
ROOM_MOVIE_LIMIT = 80
ROOM_EVENT_LIMIT = 24
REACTIONS = {"like", "dislike", "skip"}


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class RoomParticipant:
    user_id: int
    username: str
    is_host: bool = False
    progress: int = 0
    swipes: dict[int, str] = field(default_factory=dict)
    websocket: WebSocket | None = None


@dataclass
class SwipeRoom:
    code: str
    host_id: int
    movie_ids: list[int]
    participants: dict[int, RoomParticipant] = field(default_factory=dict)
    match_movie_ids: list[int] = field(default_factory=list)
    recent_events: list[dict] = field(default_factory=list)


class SwipeRoomManager:
    def __init__(self) -> None:
        self.rooms: dict[str, SwipeRoom] = {}
        self.lock = asyncio.Lock()

    async def create_room(self, current_user: User, db: AsyncSession) -> dict:
        movie_ids = await self._pick_movie_ids(db)
        if not movie_ids:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="No movies are available for a collaborative room",
            )

        async with self.lock:
            code = self._generate_unique_code()
            room = SwipeRoom(code=code, host_id=current_user.id, movie_ids=movie_ids)
            room.participants[current_user.id] = RoomParticipant(
                user_id=current_user.id,
                username=current_user.username,
                is_host=True,
            )
            self._record_event(
                room,
                event_type="created",
                user_id=current_user.id,
                username=current_user.username,
            )
            self.rooms[code] = room
            return self._snapshot(room)

    async def join_room(self, code: str, current_user: User) -> dict:
        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                raise HTTPException(status_code=404, detail="Room not found")

            participant = room.participants.get(current_user.id)
            is_new_participant = participant is None

            if is_new_participant and len(room.participants) >= ROOM_CAPACITY:
                raise HTTPException(
                    status_code=409,
                    detail="This room already has two participants",
                )

            if participant is None:
                participant = RoomParticipant(
                    user_id=current_user.id,
                    username=current_user.username,
                )
                room.participants[current_user.id] = participant
            else:
                participant.username = current_user.username

            event = self._record_event(
                room,
                event_type="joined" if is_new_participant else "rejoined",
                user_id=current_user.id,
                username=current_user.username,
            )
            snapshot = self._snapshot(room)

        await self.broadcast_state(room_code, snapshot=snapshot, event=event)
        return snapshot

    async def get_room(self, code: str, current_user: User) -> dict:
        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                raise HTTPException(status_code=404, detail="Room not found")
            if current_user.id not in room.participants:
                raise HTTPException(
                    status_code=403,
                    detail="Join the room before requesting its state",
                )
            return self._snapshot(room)

    async def connect(self, code: str, current_user: User, websocket: WebSocket) -> dict:
        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                raise HTTPException(status_code=404, detail="Room not found")

            participant = room.participants.get(current_user.id)
            if participant is None:
                raise HTTPException(
                    status_code=403,
                    detail="Join the room before opening a live session",
                )

            participant.websocket = websocket
            event = self._record_event(
                room,
                event_type="presence",
                user_id=current_user.id,
                username=current_user.username,
            )
            snapshot = self._snapshot(room)

        await self.broadcast_state(room_code, snapshot=snapshot, event=event)
        return snapshot

    async def disconnect(self, code: str, current_user: User) -> None:
        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                return

            participant = room.participants.get(current_user.id)
            if participant is None:
                return

            participant.websocket = None
            event = self._record_event(
                room,
                event_type="offline",
                user_id=current_user.id,
                username=current_user.username,
            )
            snapshot = self._snapshot(room)

        await self.broadcast_state(room_code, snapshot=snapshot, event=event)

    async def handle_swipe(
        self,
        code: str,
        current_user: User,
        movie_id: int,
        reaction: str,
    ) -> dict:
        if reaction not in REACTIONS:
            raise HTTPException(status_code=400, detail="Unsupported reaction type")

        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                raise HTTPException(status_code=404, detail="Room not found")

            participant = room.participants.get(current_user.id)
            if participant is None:
                raise HTTPException(
                    status_code=403,
                    detail="Join the room before sending swipes",
                )

            if movie_id not in room.movie_ids:
                raise HTTPException(status_code=400, detail="Movie is not in this room")

            participant.username = current_user.username
            participant.swipes[movie_id] = reaction
            participant.progress = min(
                max(participant.progress, room.movie_ids.index(movie_id) + 1),
                len(room.movie_ids),
            )

            swipe_event = self._record_event(
                room,
                event_type="swipe",
                user_id=current_user.id,
                username=current_user.username,
                movie_id=movie_id,
                reaction=reaction,
            )

            match_event = None
            if (
                reaction == "like"
                and movie_id not in room.match_movie_ids
                and len(room.participants) == ROOM_CAPACITY
                and all(
                    other_participant.swipes.get(movie_id) == "like"
                    for other_participant in room.participants.values()
                )
            ):
                room.match_movie_ids.append(movie_id)
                match_event = self._record_event(
                    room,
                    event_type="match",
                    user_id=current_user.id,
                    username=current_user.username,
                    movie_id=movie_id,
                    reaction="like",
                )

            snapshot = self._snapshot(room)

        await self.broadcast_state(
            room_code,
            snapshot=snapshot,
            event=swipe_event,
            match_event=match_event,
        )
        return snapshot

    async def broadcast_state(
        self,
        code: str,
        *,
        snapshot: dict | None = None,
        event: dict | None = None,
        match_event: dict | None = None,
    ) -> None:
        room_code = self._normalize_code(code)

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                return

            room_snapshot = snapshot or self._snapshot(room)
            active_sockets = [
                participant.websocket
                for participant in room.participants.values()
                if participant.websocket is not None
            ]

        if not active_sockets:
            return

        payload = {
            "type": "room.state",
            "room": room_snapshot,
        }
        if event is not None:
            payload["event"] = event
        if match_event is not None:
            payload["match_event"] = match_event

        stale_connections: list[WebSocket] = []
        for websocket in active_sockets:
            try:
                await websocket.send_json(payload)
            except Exception:
                stale_connections.append(websocket)

        if not stale_connections:
            return

        async with self.lock:
            room = self.rooms.get(room_code)
            if room is None:
                return

            for participant in room.participants.values():
                if participant.websocket in stale_connections:
                    participant.websocket = None

    async def _pick_movie_ids(self, db: AsyncSession) -> list[int]:
        stmt = (
            select(Movie.id)
            .where(Movie.id.is_not(None))
            .order_by(func.random())
            .limit(ROOM_MOVIE_LIMIT)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    def _generate_unique_code(self) -> str:
        for _ in range(24):
            code = "".join(
                random.choices(string.ascii_uppercase + string.digits, k=ROOM_CODE_LENGTH)
            )
            if code not in self.rooms:
                return code
        raise HTTPException(
            status_code=500,
            detail="Could not generate a unique room code",
        )

    def _normalize_code(self, code: str) -> str:
        return code.strip().upper()

    def _snapshot(self, room: SwipeRoom) -> dict:
        participants = sorted(
            room.participants.values(),
            key=lambda participant: (not participant.is_host, participant.username.lower()),
        )

        return {
            "code": room.code,
            "host_id": room.host_id,
            "movie_ids": room.movie_ids,
            "participants": [
                {
                    "user_id": participant.user_id,
                    "username": participant.username,
                    "is_host": participant.is_host,
                    "connected": participant.websocket is not None,
                    "progress": participant.progress,
                    "swipes_count": len(participant.swipes),
                }
                for participant in participants
            ],
            "match_movie_ids": room.match_movie_ids,
            "recent_events": room.recent_events[:ROOM_EVENT_LIMIT],
        }

    def _record_event(
        self,
        room: SwipeRoom,
        *,
        event_type: str,
        user_id: int | None = None,
        username: str | None = None,
        movie_id: int | None = None,
        reaction: str | None = None,
    ) -> dict:
        event = {
            "type": event_type,
            "user_id": user_id,
            "username": username,
            "movie_id": movie_id,
            "reaction": reaction,
            "created_at": utc_now().isoformat(),
        }
        room.recent_events.insert(0, event)
        room.recent_events = room.recent_events[:ROOM_EVENT_LIMIT]
        return event


swipe_room_manager = SwipeRoomManager()
