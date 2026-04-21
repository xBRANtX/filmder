from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from datetime import timedelta, date, datetime, timezone

from app import schemas, security
from data.database import get_db
from data.models import User

from jose import jwt, JWTError

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

async def get_user_by_username_or_email(db: AsyncSession, identifier: str) -> User | None:
    stmt = select(User).where(
        (User.username == identifier) | (User.email == identifier)
    )
    result = await db.execute(stmt)
    return result.scalars().first()


@router.post("/register", response_model=schemas.UserInfo, status_code=status.HTTP_201_CREATED)
async def register_user(user_data: schemas.UserCreate, db: AsyncSession = Depends(get_db)):
    """
    Регистрирует нового пользователя.
    """
    if user_data.password != user_data.password_confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match"
        )
    
    if len(user_data.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be over 6 characters"
        )
    
    stmt = select(User).where(
        (User.email == user_data.email) | (User.username == user_data.username)
    )
    result = await db.execute(stmt)
    existing_user = result.scalars().first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or username already registered"
        )
    
    if user_data.born_date >= date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Born date must be in the past"
        )
    
    password_hash = security.get_password_hash(user_data.password)
    
    new_user = User(
        display_name=user_data.display_name,
        username=user_data.username,
        email=user_data.email,
        password_hash=password_hash,
        born_date=user_data.born_date
    )

    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    
    return new_user

@router.post("/login")
async def login_for_access_token(
    response: Response,
    login_data: schemas.UserLogin,
    db: AsyncSession = Depends(get_db)
):
    """
    Аутентифицирует пользователя и устанавливает токен доступа в HTTP-куки.
    """
    user = await get_user_by_username_or_email(db, login_data.username_or_email)

    if not user or not security.verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    access_token_expires = timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )

    response.set_cookie(
        key = "access_token", 
        value = access_token, 
        httponly = True, 
        samesite = "lax",
        secure = False,
        max_age = int(access_token_expires.total_seconds()),
        path="/"
    )
    
    return {"message": "Login successful, token set in cookie"}

@router.post("/logout", response_model=schemas.LogoutResponse)
def logout(response: Response):
    """
    Выход из системы
    """
    response.delete_cookie("access_token")
    return {"message": "Logout successful"}