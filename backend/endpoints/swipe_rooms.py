from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas, security
from app.dependencies import get_current_user
from app.swipe_rooms import swipe_room_manager
from data.database import AsyncSessionLocal, get_db
from data.models import User


router = APIRouter(prefix="/swipe-rooms", tags=["Swipe Rooms"])


@router.post("/create", response_model=schemas.SwipeRoomResponse)
async def create_swipe_room(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await swipe_room_manager.create_room(current_user, db)


@router.post("/join", response_model=schemas.SwipeRoomResponse)
async def join_swipe_room(
    payload: schemas.SwipeRoomJoinRequest,
    current_user: User = Depends(get_current_user),
):
    return await swipe_room_manager.join_room(payload.code, current_user)


@router.get("/{code}", response_model=schemas.SwipeRoomResponse)
async def get_swipe_room(
    code: str,
    current_user: User = Depends(get_current_user),
):
    return await swipe_room_manager.get_room(code, current_user)


async def get_websocket_user(websocket: WebSocket, db: AsyncSession) -> User | None:
    token = websocket.cookies.get("access_token")
    if not token:
        return None

    try:
        payload = jwt.decode(token, security.SECRET_KEY, algorithms=[security.ALGORITHM])
        username = payload.get("sub")
        if not username:
            return None
    except JWTError:
        return None

    result = await db.execute(select(User).where(User.username == username))
    return result.scalar_one_or_none()


@router.websocket("/ws/{code}")
async def swipe_room_websocket(websocket: WebSocket, code: str):
    await websocket.accept()

    async with AsyncSessionLocal() as db:
        current_user = await get_websocket_user(websocket, db)
        if current_user is None:
            await websocket.close(code=4401, reason="Unauthorized")
            return

        try:
            await swipe_room_manager.connect(code, current_user, websocket)

            while True:
                payload = await websocket.receive_json()
                message_type = payload.get("type")

                if message_type == "swipe":
                    movie_id = payload.get("movie_id")
                    reaction = payload.get("reaction")

                    if not isinstance(movie_id, int) or not isinstance(reaction, str):
                        await websocket.send_json(
                            {
                                "type": "room.error",
                                "detail": "movie_id and reaction are required",
                            }
                        )
                        continue

                    await swipe_room_manager.handle_swipe(
                        code,
                        current_user,
                        movie_id=movie_id,
                        reaction=reaction,
                    )
                elif message_type == "request_state":
                    snapshot = await swipe_room_manager.get_room(code, current_user)
                    await websocket.send_json(
                        {
                            "type": "room.state",
                            "room": snapshot,
                        }
                    )
                else:
                    await websocket.send_json(
                        {
                            "type": "room.error",
                            "detail": "Unsupported room event",
                        }
                    )
        except WebSocketDisconnect:
            await swipe_room_manager.disconnect(code, current_user)
