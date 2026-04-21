from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import and_, or_, text
from sqlalchemy.future import select
from typing import List

from app import schemas
from app.dependencies import get_current_user
from data.database import get_db
from data.models import FriendRequest, Movie, Notification, User

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/search", response_model=List[schemas.UserSearchResponse])
async def search_users(
    query: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Поиск пользователей по username"""
    if not query or len(query) < 2:
        return []

    stmt = (
        select(User)
        .where(User.username.ilike(f"%{query}%"), User.id != current_user.id)
        .limit(20)
    )
    result = await db.execute(stmt)
    users = result.scalars().all()

    return [
        schemas.UserSearchResponse(
            id=u.id,
            username=u.username,
            created_at=u.created_at,
        )
        for u in users
    ]


@router.get("/{user_id}/profile", response_model=schemas.UserProfileResponse)
async def get_user_profile(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Получить профиль пользователя с лайками и дизлайками"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # ВАЖНО: сортируем по времени реакции (новые сверху)
    likes_query = text(
        """
        SELECT movie_id, created_at
        FROM ratings
        WHERE user_id = :uid AND rating = TRUE
        ORDER BY created_at DESC
        """
    )
    likes_result = await db.execute(likes_query, {"uid": user_id})
    likes_rows = likes_result.fetchall()  # [(movie_id, created_at), ...]

    dislikes_query = text(
        """
        SELECT movie_id, created_at
        FROM ratings
        WHERE user_id = :uid AND rating = FALSE
        ORDER BY created_at DESC
        """
    )
    dislikes_result = await db.execute(dislikes_query, {"uid": user_id})
    dislikes_rows = dislikes_result.fetchall()

    liked_ids = [r[0] for r in likes_rows]
    disliked_ids = [r[0] for r in dislikes_rows]

    liked_movies = []
    if liked_ids:
        res = await db.execute(select(Movie).where(Movie.id.in_(liked_ids)))
        liked_movies = res.scalars().all()

    disliked_movies = []
    if disliked_ids:
        res = await db.execute(select(Movie).where(Movie.id.in_(disliked_ids)))
        disliked_movies = res.scalars().all()

    # Восстанавливаем порядок, потому что IN(...) порядок не гарантирует
    liked_by_id = {m.id: m for m in liked_movies}
    disliked_by_id = {m.id: m for m in disliked_movies}

    # Создаем объединенный список всех реакций с датами
    all_reactions = []
    for movie_id, rated_at in likes_rows:
        m = liked_by_id.get(movie_id)
        if m:
            all_reactions.append((m, rated_at, "like"))
    
    for movie_id, rated_at in dislikes_rows:
        m = disliked_by_id.get(movie_id)
        if m:
            all_reactions.append((m, rated_at, "dislike"))
    
    # Сортируем по дате (новые сверху)
    all_reactions.sort(key=lambda x: x[1], reverse=True)
    
    # Разделяем обратно на лайки и дизлайки, сохраняя порядок по дате
    liked_movies_data = []
    disliked_movies_data = []
    
    for m, rated_at, reaction_type in all_reactions:
        movie_data = {
            "id": m.id,
            "title": m.title or "",
            "overview": m.overview or "",
            "release_year": m.release_year or 0,
            "country": m.country or "",
            "kp_rating": float(m.kp_rating) if m.kp_rating else 0.0,
            "imdb_rating": float(m.imdb_rating) if m.imdb_rating else 0.0,
            "main_actor": m.main_actor or "",
            "poster_url": m.poster_url or "",
            "adult": m.adult if m.adult is not None else False,
            "director": m.director or "",
            "created_at": rated_at,
        }
        
        if reaction_type == "like":
            liked_movies_data.append(movie_data)
        else:
            disliked_movies_data.append(movie_data)

    friends_check = text(
        """
        SELECT COUNT(*)
        FROM friends
        WHERE (user_id1 = :uid1 AND user_id2 = :uid2)
           OR (user_id1 = :uid2 AND user_id2 = :uid1)
        """
    )
    fr_res = await db.execute(
        friends_check, {"uid1": current_user.id, "uid2": user_id}
    )
    are_friends = (fr_res.scalar() or 0) > 0

    request_stmt = select(FriendRequest).where(
        or_(
            and_(
                FriendRequest.sender_id == current_user.id,
                FriendRequest.receiver_id == user_id,
                FriendRequest.status == "pending",
            ),
            and_(
                FriendRequest.sender_id == user_id,
                FriendRequest.receiver_id == current_user.id,
                FriendRequest.status == "pending",
            ),
        )
    )
    request_result = await db.execute(request_stmt)
    pending_request = request_result.scalar_one_or_none()

    friends_count_stmt = text(
        """
        SELECT COUNT(*)
        FROM friends
        WHERE user_id1 = :uid OR user_id2 = :uid
        """
    )
    total_friends_result = await db.execute(friends_count_stmt, {"uid": user_id})
    total_friends = total_friends_result.scalar() or 0

    return schemas.UserProfileResponse(
        id=user.id,
        username=user.username,
        created_at=user.created_at,
        liked_movies=[schemas.ProfileMovieResponse(**m) for m in liked_movies_data],
        disliked_movies=[schemas.ProfileMovieResponse(**m) for m in disliked_movies_data],
        friends_count=total_friends,
        are_friends=are_friends,
        pending_request=pending_request.id if pending_request else None,
        is_sender=(pending_request.sender_id == current_user.id)
        if pending_request
        else None,
    )


@router.post("/{user_id}/friend-request")
async def send_friend_request(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Отправить запрос на дружбу"""
    if user_id == current_user.id:
        raise HTTPException(
            status_code=400, detail="Cannot send friend request to yourself"
        )

    res = await db.execute(select(User).where(User.id == user_id))
    user = res.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    friends_check = text(
        """
        SELECT COUNT(*)
        FROM friends
        WHERE (user_id1 = :uid1 AND user_id2 = :uid2)
           OR (user_id1 = :uid2 AND user_id2 = :uid1)
        """
    )
    fr_res = await db.execute(
        friends_check, {"uid1": current_user.id, "uid2": user_id}
    )
    if (fr_res.scalar() or 0) > 0:
        raise HTTPException(status_code=400, detail="Already friends")

    request_stmt = select(FriendRequest).where(
        or_(
            and_(
                FriendRequest.sender_id == current_user.id,
                FriendRequest.receiver_id == user_id,
                FriendRequest.status == "pending",
            ),
            and_(
                FriendRequest.sender_id == user_id,
                FriendRequest.receiver_id == current_user.id,
                FriendRequest.status == "pending",
            ),
        )
    )
    request_result = await db.execute(request_stmt)
    existing = request_result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Friend request already exists")

    fr = FriendRequest(sender_id=current_user.id, receiver_id=user_id, status="pending")
    db.add(fr)
    await db.commit()
    await db.refresh(fr)

    notif = Notification(
        user_id=user_id,
        type="friend_request",
        message=f"{current_user.username} хочет добавить вас в друзья",
        related_user_id=current_user.id,
        friend_request_id=fr.id,
    )
    db.add(notif)
    await db.commit()

    return {"message": "Friend request sent", "friend_request_id": fr.id}


@router.post("/friend-requests/{request_id}/respond")
async def respond_to_friend_request(
    request_id: int,
    action: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Принять или отклонить запрос на дружбу"""
    if action not in ["accept", "reject"]:
        raise HTTPException(
            status_code=400, detail="Action must be 'accept' or 'reject'"
        )

    res = await db.execute(select(FriendRequest).where(FriendRequest.id == request_id))
    fr = res.scalar_one_or_none()
    if not fr:
        raise HTTPException(status_code=404, detail="Friend request not found")

    if fr.receiver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to respond")

    if fr.status != "pending":
        raise HTTPException(status_code=400, detail="Friend request already processed")

    if action == "accept":
        fr.status = "accepted"

        uid1 = min(fr.sender_id, fr.receiver_id)
        uid2 = max(fr.sender_id, fr.receiver_id)
        insert_friend = text(
            """
            INSERT INTO friends (user_id1, user_id2, created_at)
            VALUES (:uid1, :uid2, NOW())
            ON CONFLICT (user_id1, user_id2) DO NOTHING
            """
        )
        await db.execute(insert_friend, {"uid1": uid1, "uid2": uid2})

        sender_res = await db.execute(select(User).where(User.id == fr.sender_id))
        sender = sender_res.scalar_one_or_none()

        if sender:
            notif = Notification(
                user_id=fr.sender_id,
                type="friend_accepted",
                message=f"{current_user.username} принял(а) ваш запрос на дружбу",
                related_user_id=current_user.id,
                friend_request_id=fr.id,
            )
            db.add(notif)

    else:
        fr.status = "rejected"

        sender_res = await db.execute(select(User).where(User.id == fr.sender_id))
        sender = sender_res.scalar_one_or_none()

        if sender:
            notif = Notification(
                user_id=fr.sender_id,
                type="friend_rejected",
                message=f"{current_user.username} отклонил(а) ваш запрос на дружбу",
                related_user_id=current_user.id,
                friend_request_id=fr.id,
            )
            db.add(notif)

    await db.commit()
    return {"message": f"Friend request {action}ed"}


@router.get("/friends", response_model=List[schemas.UserSearchResponse])
async def get_friends(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Получить список друзей текущего пользователя"""
    friends_stmt = text(
        """
        SELECT u.id, u.username, u.created_at
        FROM users u
        JOIN friends f ON (
          (f.user_id1 = u.id AND f.user_id2 = :uid)
          OR
          (f.user_id2 = u.id AND f.user_id1 = :uid)
        )
        ORDER BY u.username
        """
    )
    res = await db.execute(friends_stmt, {"uid": current_user.id})
    rows = res.fetchall()

    return [
        schemas.UserSearchResponse(id=r[0], username=r[1], created_at=r[2]) for r in rows
    ]


@router.get("/notifications", response_model=List[schemas.NotificationResponse])
async def get_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Получить уведомления текущего пользователя"""
    stmt = (
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
    )
    result = await db.execute(stmt)
    notifications = result.scalars().all()
    return [schemas.NotificationResponse.model_validate(n) for n in notifications]


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Отметить уведомление как прочитанное"""
    stmt = select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    )
    result = await db.execute(stmt)
    notification = result.scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    notification.is_read = True
    await db.commit()
    return {"message": "Notification marked as read"}
