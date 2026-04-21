from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Literal
from datetime import datetime

FeedbackType = Literal["like", "dislike", "skip", "details_open"]

EVENT_WEIGHTS = {
    "like": 1.0,
    "dislike": -0.9,
    "skip": -0.2,
    "details_open": 0.25,
}

async def save_user_movie_event(
    user_id: int,
    movie_id: int,
    event_type: FeedbackType,
    db: AsyncSession,
    *,
    source: str = "dashboard",
    room_code: str | None = None,
) -> tuple[bool, str]:
    current_time = datetime.now()

    try:
        if event_type in ("like", "dislike"):
            rating_value = event_type == "like"

            upsert_rating_stmt = text(
                """
                INSERT INTO ratings (user_id, movie_id, rating, created_at)
                VALUES (:uid, :mid, :rating_val, :c_at)
                ON CONFLICT (user_id, movie_id)
                DO UPDATE SET
                    rating = EXCLUDED.rating,
                    created_at = EXCLUDED.created_at;
                """
            )
            await db.execute(
                upsert_rating_stmt,
                {
                    "uid": user_id,
                    "mid": movie_id,
                    "rating_val": rating_value,
                    "c_at": current_time,
                },
            )

        insert_suggested_stmt = text(
            """
            INSERT INTO suggested_movies (user_id, movie_id, suggested_at)
            VALUES (:uid, :mid, :s_at)
            ON CONFLICT (user_id, movie_id) DO NOTHING;
            """
        )
        await db.execute(
            insert_suggested_stmt,
            {
                "uid": user_id,
                "mid": movie_id,
                "s_at": current_time,
            },
        )

        insert_event_stmt = text(
            """
            INSERT INTO user_movie_events
                (user_id, movie_id, event_type, event_weight, source, room_code, created_at)
            VALUES
                (:uid, :mid, :etype, :eweight, :source, :room_code, :c_at);
            """
        )
        await db.execute(
            insert_event_stmt,
            {
                "uid": user_id,
                "mid": movie_id,
                "etype": event_type,
                "eweight": EVENT_WEIGHTS[event_type],
                "source": source,
                "room_code": room_code,
                "c_at": current_time,
            },
        )

        await db.commit()
        return True, f"Event '{event_type}' saved for movie {movie_id}."

    except Exception as e:
        await db.rollback()
        return False, f"Error processing feedback: {str(e)}"

# совместимость со старым кодом
async def update_rating_in_db(
    user_id: int,
    movie_id: int,
    feedback_type: Literal["like", "dislike", "skip"],
    db: AsyncSession,
) -> tuple[bool, str]:
    return await save_user_movie_event(
        user_id=user_id,
        movie_id=movie_id,
        event_type=feedback_type,
        db=db,
        source="dashboard",
    )