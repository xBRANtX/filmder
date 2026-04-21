import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import MovieCard from "../components/dashboard/MovieCard";
import { useAuth } from "../context/AuthContext";
import { usersAPI } from "../services/api";

const formatReactionDate = (value) => {
  if (!value) return "Без даты";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Без даты";

  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getReactionBadge = (type) => {
  if (type === "like") {
    return {
      text: "Лайк",
      className: "border-emerald-400/100 bg-emerald-500/30 text-emerald-100",
    };
  }

  return {
    text: "Дизлайк",
    className: "border-rose-400/100 bg-rose-500/30 text-rose-100",
  };
};

const ReactionStoryTile = ({ movie, onOpen }) => {
  const badge = getReactionBadge(movie.reactionType);

  return (
    <button
      type="button"
      onClick={() => onOpen(movie)}
      className="group flex w-full flex-col overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.03] text-left transition hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.05]"
    >
      <div
        className="relative aspect-[2/3] w-full bg-cover bg-center"
        style={{
          backgroundImage: movie.poster_url
            ? `linear-gradient(180deg, rgba(7,17,31,0.04), rgba(7,17,31,0.12) 45%, rgba(7,17,31,0.72)), url(${movie.poster_url})`
            : "linear-gradient(160deg, rgba(246,181,68,0.36), rgba(7,17,31,0.9) 55%, rgba(37,121,124,0.5))",
        }}
      >
        <div className="absolute left-3 top-3">
          <span
            className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] ${badge.className}`}
          >
            {badge.text}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <div className="rounded-[18px] border border-white/10 bg-black/35 px-3 py-2 backdrop-blur-sm">
            <p className="line-clamp-2 text-sm font-semibold text-white">
              {movie.title || "Без названия"}
            </p>
            <p className="mt-1 text-xs text-white/70">
              {formatReactionDate(movie.created_at)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <p className="truncate text-xs text-soft">
          {movie.release_year || "Без даты"}
        </p>
        <p className="shrink-0 text-xs font-medium text-soft">
          КП {movie.kp_rating?.toFixed?.(1) || movie.kp_rating || "N/A"}
        </p>
      </div>
    </button>
  );
};

export default function UserProfile({ isModal = false }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, isAuthenticated } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [isMovieFlipped, setIsMovieFlipped] = useState(false);
  const [isRemovingFriend, setIsRemovingFriend] = useState(false);

  const closeProfile = () => {
    if (location.state?.backgroundLocation) {
      navigate(-1);
      return;
    }
    navigate("/dashboard");
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    let active = true;

    const loadProfile = async () => {
      try {
        setLoading(true);
        setError("");
        const nextProfile = await usersAPI.getUserProfile(Number(userId));

        if (active) {
          setProfile(nextProfile);
        }
      } catch (requestError) {
        console.error(requestError);
        if (active) {
          setError(
            requestError.response?.data?.detail ||
              requestError.message ||
              "Не удалось загрузить профиль.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    if (userId) {
      loadProfile();
    }

    return () => {
      active = false;
    };
  }, [isAuthenticated, navigate, userId]);

  const handleSendFriendRequest = async () => {
    if (!profile) return;

    try {
      setMessage("");
      await usersAPI.sendFriendRequest(profile.id);

      setProfile((currentProfile) =>
        currentProfile
          ? {
              ...currentProfile,
              pending_request: true,
              is_sender: true,
            }
          : currentProfile,
      );
    } catch (requestError) {
      console.error(requestError);
      setMessage(requestError.response?.data?.detail || "Не удалось отправить запрос.");
    }
  };

  const handleRemoveFriend = async () => {
    if (!profile || isRemovingFriend) return;

    try {
      setIsRemovingFriend(true);
      setMessage("");

      await usersAPI.removeFriend(profile.id);

      setProfile((currentProfile) =>
        currentProfile
          ? {
              ...currentProfile,
              are_friends: false,
              pending_request: false,
              is_sender: false,
              friends_count: Math.max((currentProfile.friends_count || 1) - 1, 0),
            }
          : currentProfile,
      );

      setMessage("Пользователь удалён из друзей.");
    } catch (requestError) {
      console.error(requestError);
      setMessage(requestError.response?.data?.detail || "Не удалось удалить из друзей.");
    } finally {
      setIsRemovingFriend(false);
    }
  };

  const handleOpenMovie = (movie) => {
    setSelectedMovie(movie);
    setIsMovieFlipped(false);
  };

  const handleCloseMovie = () => {
    setSelectedMovie(null);
    setIsMovieFlipped(false);
  };

  const isOwnProfile = currentUser?.id === Number(userId);

  const reactionHistory = useMemo(() => {
    if (!profile) return [];

    const likes = (profile.liked_movies || []).map((movie) => ({
      ...movie,
      reactionType: "like",
    }));

    const dislikes = (profile.disliked_movies || []).map((movie) => ({
      ...movie,
      reactionType: "dislike",
    }));

    return [...likes, ...dislikes].sort((a, b) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      return bTime - aTime;
    });
  }, [profile]);

  const content = loading ? (
    <div className="flex min-h-[60vh] items-center justify-center">
      <p className="text-sm text-soft">Загружаем профиль…</p>
    </div>
  ) : error || !profile ? (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="display-title text-3xl font-semibold">Профиль недоступен</p>
      <p className="max-w-xl text-sm leading-7 text-soft">
        {error || "Пользователь не найден."}
      </p>
      <button
        type="button"
        className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105"
        onClick={closeProfile}
      >
        Назад
      </button>
    </div>
  ) : (
    <div className="space-y-6">
      <section className="panel-strong overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <button
              type="button"
              className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
              onClick={closeProfile}
            >
              Назад
            </button>

            <p className="mt-6 text-xs uppercase tracking-[0.28em] text-soft">
              Профиль пользователя
            </p>

            <h1 className="display-title mt-4 text-5xl font-semibold sm:text-6xl">
              @{profile.username}
            </h1>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[340px]">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.22em] text-soft">Друзья</p>
              <p className="mt-2 display-title text-3xl font-semibold">
                {profile.friends_count}
              </p>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.22em] text-soft">Лайки</p>
              <p className="mt-2 display-title text-3xl font-semibold">
                {profile.liked_movies.length}
              </p>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.22em] text-soft">Дизлайки</p>
              <p className="mt-2 display-title text-3xl font-semibold">
                {profile.disliked_movies.length}
              </p>
            </div>
          </div>
        </div>

        {message ? (
          <div className="mt-6 rounded-[20px] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-soft">
            {message}
          </div>
        ) : null}

        {!isOwnProfile && !profile.are_friends && !profile.pending_request ? (
          <button
            type="button"
            className="mt-6 rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105"
            onClick={handleSendFriendRequest}
          >
            Добавить в друзья
          </button>
        ) : null}

        {!isOwnProfile && profile.pending_request && profile.is_sender ? (
          <div className="mt-6 rounded-full border border-white/10 px-5 py-3 text-sm text-soft">
            Запрос дружбы уже отправлен.
          </div>
        ) : null}

        {!isOwnProfile && profile.pending_request && !profile.is_sender ? (
          <div className="mt-6 rounded-full border border-white/10 px-5 py-3 text-sm text-soft">
            У вас есть входящий запрос дружбы от этого пользователя.
          </div>
        ) : null}

        {!isOwnProfile && profile.are_friends ? (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-5 py-3 text-sm text-emerald-100">
              Вы уже друзья.
            </div>

            <button
              type="button"
              onClick={handleRemoveFriend}
              disabled={isRemovingFriend}
              className="rounded-full border border-rose-400/25 bg-rose-500/10 px-5 py-3 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRemovingFriend ? "Удаление..." : "Удалить из друзей"}
            </button>
          </div>
        ) : null}
      </section>

      <section className="panel p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-soft">Feed</p>
            <h2 className="display-title mt-2 text-3xl font-semibold">
              История фильмов
            </h2>
          </div>

          <div className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-soft">
            Всего реакций: {reactionHistory.length}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {reactionHistory.length > 0 ? (
            reactionHistory.map((movie) => (
              <ReactionStoryTile
                key={`${movie.reactionType}-${movie.id}-${movie.created_at || "no-date"}`}
                movie={movie}
                onOpen={handleOpenMovie}
              />
            ))
          ) : (
            <div className="col-span-full rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-6 text-sm text-soft">
              Пока нет истории реакций.
            </div>
          )}
        </div>
      </section>

      {selectedMovie ? (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-md"
          onClick={handleCloseMovie}
        >
          <button
            type="button"
            className="absolute top-16 z-[160] rounded-full border border-white/10 bg-black/40 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-black/60"
            onClick={handleCloseMovie}
          >
            Закрыть
          </button>
          <div
            className="relative flex max-h-[94vh] w-full max-w-[560px] items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            <MovieCard
              movie={selectedMovie}
              isFlipped={isMovieFlipped}
              overlayAction={null}
              style={{}}
              modeLabel={selectedMovie.reactionType === "like" ? "Лайк" : "Дизлайк"}
              isGuarded={false}
              onAdultReveal={() => {}}
              onFlip={() => setIsMovieFlipped((prev) => !prev)}
              onPointerDown={() => {}}
              onPointerMove={() => {}}
              onPointerUp={() => {}}
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  if (!isModal) {
    return <div className="page-shell">{content}</div>;
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/72 p-3 pt-6 backdrop-blur-md sm:p-4 sm:pt-8"
      onClick={closeProfile}
    >
      <div
        className="scrollbar-subtle max-h-[92vh] w-full max-w-[1280px] overflow-y-auto rounded-[32px] border border-white/10 bg-[rgba(7,13,24,0.94)] p-4 shadow-[0_32px_120px_rgba(3,8,18,0.65)] sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        {content}
      </div>
    </div>
  );
}