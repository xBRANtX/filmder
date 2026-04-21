from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from data.database import get_db
import asyncio
from concurrent.futures import ThreadPoolExecutor

from app.utils.recommender import (
    compute_recommendations_sync,
    load_user_signals,
    load_all_movie_genres,
    MOVIE_IDS,
)

router = APIRouter(prefix="/recommend", tags=["recommend"])
executor = ThreadPoolExecutor(max_workers=4)

async def run_in_thread(func, *args):
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(executor, lambda: func(*args))

@router.post("/{user_id}")
async def recommend(
    user_id: int,
    top_k: int = 15,
    db: AsyncSession = Depends(get_db)
):
    try:
        user_signals = await load_user_signals(user_id, db)
        movie_genres = await load_all_movie_genres(db, MOVIE_IDS)

        recommendations = await run_in_thread(
            compute_recommendations_sync,
            user_signals,
            movie_genres,
            top_k,
            user_id,
            None,
            True,
        )

        exclude_movie_ids = sorted(
            set(user_signals["liked"]) |
            set(user_signals["disliked"]) |
            set(user_signals["suggested"])
        )

        return {
            "recommendations": recommendations,
            "exclude_movie_ids": exclude_movie_ids,
        }

    except Exception as e:
        raise HTTPException(500, f"Recommendation error: {e}")