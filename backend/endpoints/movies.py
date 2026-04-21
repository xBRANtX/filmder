from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List

from app import schemas
from data.database import get_db
from data.models import Movie, User

from app.utils.movie_service import save_user_movie_event, update_rating_in_db
from app.schemas import FeedbackPayload, RatingUpdateResult
from app.dependencies import get_current_user

router = APIRouter(
    prefix="/movies",
    tags=["Movies/Feedback"]
)

# GET /movies - Получить список всех фильмов
@router.get("/", response_model=List[schemas.MovieResponse])
async def get_getAll_movies(
    search: str = None,
    db: AsyncSession = Depends(get_db)
):
    if search:
        result = await db.execute(
            select(Movie)
            .where(Movie.title.ilike(f"%{search}%"))
            .options(selectinload(Movie.genres))
        )
    else:
        result = await db.execute(
            select(Movie).options(selectinload(Movie.genres))
        )
    
    movies = result.scalars().all()
    
    return movies

# GET /movies/{movie_id} - Получить один фильм по ID (опционально)
@router.get("/{movie_id}", response_model=schemas.MovieResponse)
async def get_movie(movie_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Movie)
        .filter(Movie.id == movie_id)
        .options(selectinload(Movie.genres))
    )
    
    movie = result.scalar_one_or_none()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")
        
    return movie

@router.post("/{movie_id}/feedback", response_model=RatingUpdateResult)
async def post_feedback(
    movie_id: int, 
    payload: FeedbackPayload, 
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user) 
):
    user_id = current_user.id 
    
    success, message = await update_rating_in_db(
        user_id, 
        movie_id, 
        payload.type, 
        db
    )
    
    if not success:
        raise HTTPException(
            status_code=500,
            detail=message
        )
        
    return RatingUpdateResult(movie_id=movie_id, user_id=user_id, status=message)

@router.post("/{movie_id}/details-open")
async def register_details_open(
    movie_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ok, message = await save_user_movie_event(
        user_id=current_user.id,
        movie_id=movie_id,
        event_type="details_open",
        db=db,
        source="details",
    )
    if not ok:
        raise HTTPException(status_code=500, detail=message)
    return {"detail": message}