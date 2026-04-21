from dotenv import load_dotenv
import os

load_dotenv()

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from data import models
from data.database import get_db
from endpoints import auth, movies, recommend, users, swipe_rooms
from .schemas import UserInfo
from .dependencies import get_current_user

app = FastAPI(
    title="Filmder API",
    description="API для рекомендательной системы фильмов.",
    version="0.0.1"
)

origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://192.168.1.104:8081",
    "http://localhost:8081"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(movies.router)
app.include_router(recommend.router)
app.include_router(swipe_rooms.router)

@app.get("/", tags=["Root"])
def read_root():
    return {"message": "Welcome to Filmder API!"}

@app.get("/users/me", response_model=UserInfo)
async def read_users_me(current_user: models.User = Depends(get_current_user)):
    return current_user

app.include_router(users.router)
