import math
import numpy as np
import random
import os
import pickle
from collections import defaultdict
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

CURRENT_DIR = os.path.dirname(__file__)
MODELS_DIR = os.path.join(CURRENT_DIR, "..", "models")

data = np.load(os.path.join(MODELS_DIR, "embeddings_and_ids.npz"))
MOVIE_IDS = data["movie_ids"]
MOVIE_EMBEDDINGS = data["movie_embeddings"].astype(np.float32)

# Нормализуем все эмбеддинги фильмов один раз при старте,
# чтобы dot product был эквивалентен cosine similarity.
MOVIE_EMBEDDINGS = MOVIE_EMBEDDINGS / (
    np.linalg.norm(MOVIE_EMBEDDINGS, axis=1, keepdims=True) + 1e-8
)

with open(os.path.join(MODELS_DIR, "preprocessing.pkl"), "rb") as f:
    PREPROCESSING = pickle.load(f)

MOVIE_ID_TO_INDEX = {int(mid): i for i, mid in enumerate(MOVIE_IDS)}

TOP_POPULAR_MOVIES = [
    3498, 328, 312, 370, 474, 355, 526, 530, 324, 439,
    4374, 9691, 5492, 341, 335, 367, 12244, 458, 672, 3561,
    322, 7908, 430, 627, 7226, 9617, 689, 656, 2717, 488,
    5319, 5167, 889, 770, 610, 8408, 5619, 3730, 7945, 8118,
    463, 620, 14403, 799, 619, 738, 7816, 466, 873, 706
]

EVENT_BASE_WEIGHTS = {
    "like": 1.0,
    "dislike": -0.35,
    "skip": 0,
    "details_open": 0.15,
    "room_like": 1.1,
    "room_dislike": -0.4,
    "room_match": 1.25,
}

_movie_genres_cache = None
_popularity_rank = {movie_id: idx for idx, movie_id in enumerate(TOP_POPULAR_MOVIES)}

def _utcnow():
    return datetime.now(timezone.utc)

def _as_aware(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt

def _time_decay(created_at, tau_days=45.0):
    if created_at is None:
        return 1.0
    now = _utcnow()
    created_at = _as_aware(created_at)
    delta_days = max((now - created_at).total_seconds() / 86400.0, 0.0)
    return math.exp(-delta_days / tau_days)

def _normalize_vector(vec):
    norm = np.linalg.norm(vec)
    if norm < 1e-8:
        return vec
    return vec / norm

def _popularity_score(movie_id: int) -> float:
    rank = _popularity_rank.get(movie_id)
    if rank is None:
        return 0.0
    return 1.0 - (rank / max(len(TOP_POPULAR_MOVIES) - 1, 1))

async def load_user_signals(user_id: int, db: AsyncSession):
    result = await db.execute(
        text(
            """
            SELECT movie_id, event_type, event_weight, created_at
            FROM user_movie_events
            WHERE user_id = :uid
            ORDER BY created_at DESC
            """
        ),
        {"uid": user_id},
    )
    event_rows = result.fetchall()

    result2 = await db.execute(
        text("SELECT movie_id FROM suggested_movies WHERE user_id = :uid"),
        {"uid": user_id},
    )
    suggested_rows = result2.fetchall()

    result3 = await db.execute(
        text("SELECT movie_id, rating, created_at FROM ratings WHERE user_id = :uid"),
        {"uid": user_id},
    )
    rating_rows = result3.fetchall()

    suggested = {int(r[0]) for r in suggested_rows} if suggested_rows else set()

    liked = []
    disliked = []
    for movie_id, rating, _created_at in rating_rows:
        if rating is True:
            liked.append(int(movie_id))
        else:
            disliked.append(int(movie_id))

    events = []
    if event_rows:
        for movie_id, event_type, event_weight, created_at in event_rows:
            movie_id = int(movie_id)
            if movie_id not in MOVIE_ID_TO_INDEX:
                continue
            events.append(
                {
                    "movie_id": movie_id,
                    "event_type": event_type,
                    "event_weight": float(event_weight),
                    "created_at": created_at,
                }
            )
    else:
        # fallback на старые ratings, если events ещё пустая таблица
        for movie_id, rating, created_at in rating_rows:
            movie_id = int(movie_id)
            if movie_id not in MOVIE_ID_TO_INDEX:
                continue
            event_type = "like" if rating else "dislike"
            events.append(
                {
                    "movie_id": movie_id,
                    "event_type": event_type,
                    "event_weight": EVENT_BASE_WEIGHTS[event_type],
                    "created_at": created_at,
                }
            )

    return {
        "events": events,
        "liked": liked,
        "disliked": disliked,
        "suggested": suggested,
    }

async def load_all_movie_genres(db: AsyncSession, movie_ids: np.ndarray):
    global _movie_genres_cache
    if _movie_genres_cache is not None:
        return _movie_genres_cache

    movie_ids_list = movie_ids.tolist()
    batch_size = 1000
    movie_genres = {}

    for i in range(0, len(movie_ids_list), batch_size):
        batch = movie_ids_list[i:i + batch_size]
        placeholders = ",".join([f":id{j}" for j in range(len(batch))])
        params = {f"id{j}": int(movie_id) for j, movie_id in enumerate(batch)}

        result = await db.execute(
            text(
                f"""
                SELECT mg.movie_id, g.genre
                FROM movie_genres mg
                JOIN genres g ON mg.genre_id = g.id
                WHERE mg.movie_id IN ({placeholders})
                """
            ),
            params,
        )
        rows = result.fetchall()

        for movie_id, genre in rows:
            movie_id = int(movie_id)
            if movie_id not in movie_genres:
                movie_genres[movie_id] = []
            movie_genres[movie_id].append(genre)

    _movie_genres_cache = movie_genres
    return movie_genres

def _build_user_profile(events):
    weighted_sum = None
    total_weight = 0.0

    for event in events:
        if event["event_type"] not in {"like", "room_like", "room_match", "details_open"}:
            continue

        movie_id = event["movie_id"]
        idx = MOVIE_ID_TO_INDEX.get(movie_id)
        if idx is None:
            continue

        weight = float(event["event_weight"]) * _time_decay(event.get("created_at"))

        if weight <= 0:
            continue

        emb = MOVIE_EMBEDDINGS[idx]

        if weighted_sum is None:
            weighted_sum = emb * weight
        else:
            weighted_sum += emb * weight

        total_weight += weight

    if weighted_sum is None or total_weight < 1e-8:
        return None

    profile = weighted_sum / total_weight
    return _normalize_vector(profile)

def _build_genre_weights(events, movie_genres):
    genre_weights = defaultdict(float)

    for event in events:
        movie_id = event["movie_id"]
        genres = movie_genres.get(movie_id, [])
        if not genres:
            continue

        weight = float(event["event_weight"]) * _time_decay(event.get("created_at"))
        per_genre = weight / max(len(genres), 1)

        for genre in genres:
            genre_weights[genre] += per_genre

    return dict(genre_weights)

def _build_negative_profile(events):
    weighted_sum = None
    total_weight = 0.0

    for event in events:
        if event["event_type"] not in {"dislike", "room_dislike"}:
            continue

        movie_id = event["movie_id"]
        idx = MOVIE_ID_TO_INDEX.get(movie_id)
        if idx is None:
            continue

        weight = abs(float(event["event_weight"])) * _time_decay(event.get("created_at"))
        if weight <= 0:
            continue

        emb = MOVIE_EMBEDDINGS[idx]

        if weighted_sum is None:
            weighted_sum = emb * weight
        else:
            weighted_sum += emb * weight

        total_weight += weight

    if weighted_sum is None or total_weight < 1e-8:
        return None

    profile = weighted_sum / total_weight
    return _normalize_vector(profile)

def _genre_score(movie_id, movie_genres, genre_weights):
    genres = movie_genres.get(movie_id, [])
    if not genres or not genre_weights:
        return 0.0
    values = [genre_weights.get(genre, 0.0) for genre in genres]
    raw = sum(values) / max(len(values), 1)
    return max(min(raw, 1.0), -1.0)

def _fallback_recommendations(exclude_set, top_k, user_id=None):
    available = [mid for mid in TOP_POPULAR_MOVIES if mid not in exclude_set]
    if user_id is not None:
        random.seed(user_id)
    random.shuffle(available)
    if user_id is not None:
        random.seed()
    return available[:top_k]

def _rerank_diverse(candidate_ids, candidate_scores, movie_genres, top_k):
    selected = []
    selected_set = set()
    primary_genre_count = defaultdict(int)

    for movie_id in candidate_ids:
        if movie_id in selected_set:
            continue

        adjusted_score = candidate_scores[movie_id]
        genres = movie_genres.get(movie_id, [])
        primary_genre = genres[0] if genres else None

        if primary_genre is not None:
            adjusted_score -= 0.08 * primary_genre_count[primary_genre]

        too_similar_genre_overlap = 0
        movie_genre_set = set(genres)
        for selected_id in selected[-3:]:
            selected_genres = set(movie_genres.get(selected_id, []))
            if movie_genre_set and selected_genres and len(movie_genre_set & selected_genres) >= 2:
                too_similar_genre_overlap += 1

        adjusted_score -= 0.04 * too_similar_genre_overlap
        candidate_scores[movie_id] = adjusted_score

    resorted = sorted(candidate_ids, key=lambda mid: candidate_scores[mid], reverse=True)

    for movie_id in resorted:
        if movie_id in selected_set:
            continue

        genres = movie_genres.get(movie_id, [])
        primary_genre = genres[0] if genres else None

        if primary_genre is not None and primary_genre_count[primary_genre] >= 3 and len(selected) < top_k - 2:
            continue

        selected.append(movie_id)
        selected_set.add(movie_id)
        if primary_genre is not None:
            primary_genre_count[primary_genre] += 1

        if len(selected) >= top_k:
            break

    return selected

def compute_recommendations_sync(
    user_signals,
    movie_genres,
    top_k=15,
    user_id=None,
    collaborative_scores=None,
    return_debug=False,
):
    events = user_signals["events"]
    liked = user_signals["liked"]
    disliked = user_signals["disliked"]
    suggested = user_signals["suggested"]

    exclude_set = set(liked) | set(disliked) | set(suggested)

    strong_positive_events = [
        e for e in events if e["event_type"] in ("like", "room_like", "room_match")
    ]
    total_signal = len(events)

    use_ml = total_signal >= 6 and len(strong_positive_events) >= 3
    if not use_ml:
        fallback_ids = _fallback_recommendations(exclude_set, top_k, user_id=user_id)
        if not return_debug:
            return fallback_ids

        return [
            {
                "movie_id": mid,
                "match_percent": 50,
                "debug": {
                    "final_score": 0.0,
                    "embedding_score": 0.0,
                    "genre_score": 0.0,
                    "genre_bonus": 0.0,
                    "popularity_bonus": round(0.05 * _popularity_score(mid), 4),
                    "collaborative_bonus": 0.0,
                    "matched_genres": movie_genres.get(mid, []),
                    "profile_signals_used": total_signal,
                    "reason": "Fallback: недостаточно пользовательских сигналов, выбран из популярных фильмов",
                },
            }
            for mid in fallback_ids
        ]

    user_profile = _build_user_profile(events)
    negative_profile = _build_negative_profile(events)
    if user_profile is None:
        fallback_ids = _fallback_recommendations(exclude_set, top_k, user_id=user_id)
        if not return_debug:
            return fallback_ids

        return [
            {
                "movie_id": mid,
                "match_percent": 50,
                "debug": {
                    "final_score": 0.0,
                    "embedding_score": 0.0,
                    "genre_score": 0.0,
                    "genre_bonus": 0.0,
                    "popularity_bonus": round(0.05 * _popularity_score(mid), 4),
                    "collaborative_bonus": 0.0,
                    "matched_genres": movie_genres.get(mid, []),
                    "profile_signals_used": total_signal,
                    "reason": "Fallback: не удалось построить профиль пользователя",
                },
            }
            for mid in fallback_ids
        ]

    sims = MOVIE_EMBEDDINGS @ user_profile
    genre_weights = _build_genre_weights(events, movie_genres)

    candidate_scores = {}
    candidate_ids = []
    candidate_debug = {}

    positive_genres = {g for g, w in genre_weights.items() if w > 0}

    for i, mid_raw in enumerate(MOVIE_IDS):
        movie_id = int(mid_raw)
        if movie_id in exclude_set:
            continue

        embedding_score = float(sims[i])

        negative_penalty = 0.0
        if negative_profile is not None:
            negative_penalty = float(MOVIE_EMBEDDINGS[i] @ negative_profile)
        raw_genre_score = _genre_score(movie_id, movie_genres, genre_weights)
        genre_bonus = 0.20 * raw_genre_score
        popularity_bonus = 0.05 * _popularity_score(movie_id)
        collaborative_bonus = 0.0
        if collaborative_scores:
            collaborative_bonus = 0.10 * float(collaborative_scores.get(movie_id, 0.0))

        final_score = (
            0.78 * embedding_score
            - 0.18 * negative_penalty
            + genre_bonus
            + popularity_bonus
            + collaborative_bonus
        )

        genres = movie_genres.get(movie_id, [])
        matched_genres = [g for g in genres if g in positive_genres]

        reasons = []
        if embedding_score >= 0.65:
            reasons.append("сильно похож на понравившиеся фильмы")
        elif embedding_score >= 0.45:
            reasons.append("умеренно похож на понравившиеся фильмы")
        elif embedding_score <= 0.1 and matched_genres:
            reasons.append("выбран в основном по совпадению жанров")
        elif embedding_score <= 0.1:
            reasons.append("слабое совпадение по профилю, но попал в shortlist")

        if matched_genres:
            reasons.append(f"совпадают жанры: {', '.join(matched_genres[:3])}")

        if popularity_bonus > 0.02:
            reasons.append("фильм популярен среди общей аудитории")

        if collaborative_bonus > 0.03:
            reasons.append("нравится пользователям с похожим вкусом")

        if not reasons:
            reasons.append("подходит по общему профилю предпочтений")

        candidate_scores[movie_id] = final_score
        candidate_ids.append(movie_id)
        candidate_debug[movie_id] = {
            "final_score": round(float(final_score), 4),
            "embedding_score": round(float(embedding_score), 4),
            "genre_score": round(float(raw_genre_score), 4),
            "genre_bonus": round(float(genre_bonus), 4),
            "popularity_bonus": round(float(popularity_bonus), 4),
            "collaborative_bonus": round(float(collaborative_bonus), 4),
            "matched_genres": matched_genres,
            "profile_signals_used": total_signal,
            "reason": "; ".join(reasons),
        }

    if not candidate_ids:
        fallback_ids = _fallback_recommendations(exclude_set, top_k, user_id=user_id)
        if not return_debug:
            return fallback_ids

        return [
            {
                "movie_id": mid,
                "match_percent": 50,
                "debug": {
                    "final_score": 0.0,
                    "embedding_score": 0.0,
                    "genre_score": 0.0,
                    "genre_bonus": 0.0,
                    "popularity_bonus": round(0.05 * _popularity_score(mid), 4),
                    "collaborative_bonus": 0.0,
                    "matched_genres": movie_genres.get(mid, []),
                    "profile_signals_used": total_signal,
                    "reason": "Fallback: кандидаты не найдены",
                },
            }
            for mid in fallback_ids
        ]

    candidate_ids.sort(key=lambda mid: candidate_scores[mid], reverse=True)
    shortlist = candidate_ids[: max(top_k * 4, 50)]
    final_ids = _rerank_diverse(shortlist, candidate_scores, movie_genres, top_k)

    if not return_debug:
        return final_ids

    results = []
    for movie_id in final_ids:
        embedding_score = float(candidate_debug[movie_id]["embedding_score"])
        match_percent = int(round(((embedding_score + 1.0) / 2.0) * 100))
        match_percent = max(1, min(99, match_percent))

        results.append(
            {
                "movie_id": movie_id,
                "match_percent": match_percent,
                "debug": candidate_debug[movie_id],
            }
        )

    return results