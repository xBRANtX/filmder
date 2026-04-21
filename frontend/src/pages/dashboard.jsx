import {
  startTransition,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { useNavigate, useLocation } from "react-router-dom";


import bellimg from "../assets/images/bell.png";
import accountbuttonimg from "../assets/images/icon-user.png";
import friendListImg from "../assets/images/friends.png";
import fireImg from "../assets/images/fire.png";
import settingsImg from "../assets/images/free-icon-setting.png";
import likeActionImg from "../assets/images/thumbs-up.png";
import dislikeActionImg from "../assets/images/thumbs-down.png";
import infoActionImg from "../assets/images/free-icon-letter-i-5379123.png";
import skipActionImg from "../assets/images/next.png";
import downActionImg from "../assets/images/down.png";
import MovieCard from "../components/dashboard/MovieCard";
import SwipeRoomPanel from "../components/dashboard/SwipeRoomPanel";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { moviesAPI, swipeRoomsAPI, usersAPI } from "../services/api";

const indexKey = (userId) => `filmder-dashboard-index-${userId}`;
const unique = (items) => [...new Set(items)];
const parseRecoPayload = (payload) => {
  const recommendationsRaw = Array.isArray(payload)
    ? payload
    : payload?.recommendations ?? payload?.ids ?? [];

  const recommendations = (Array.isArray(recommendationsRaw) ? recommendationsRaw : [])
    .map((item) => {
      if (typeof item === "number") {
        return { movie_id: item, match_percent: null, debug: null };
      }

      if (item && Number.isFinite(Number(item.movie_id))) {
        return {
          movie_id: Number(item.movie_id),
          match_percent:
            typeof item.match_percent === "number" ? item.match_percent : null,
          debug: item.debug ?? null,
        };
      }

      return null;
    })
    .filter(Boolean);

  const excludeMovieIds = Array.isArray(payload?.exclude_movie_ids)
    ? payload.exclude_movie_ids.map(Number).filter(Number.isFinite)
    : [];

  return {
    recommendations,
    excludeMovieIds,
  };
};

function MatchCelebrationOverlay({ visible, movieTitle, animationKey }) {
  if (!visible) return null;

  const pieces = Array.from({ length: 30 }, (_, index) => {
    const left = `${Math.random() * 100}%`;
    const delay = `${Math.random() * 0.45}s`;
    const duration = `${1.7 + Math.random() * 1.1}s`;
    const size = 8 + Math.round(Math.random() * 12);
    const rotate = `${Math.random() * 360}deg`;

    const variants = [
      "#f6b544",
      "#6dd3ce",
      "#ffffff",
      "#f9a8d4",
      "#c4b5fd",
      "#86efac",
    ];

    return {
      id: `${animationKey}-${index}`,
      left,
      delay,
      duration,
      size,
      rotate,
      color: variants[index % variants.length],
    };
  });

  return (
    <>
      <style>
        {`
          @keyframes match-confetti-fall {
            0% {
              transform: translate3d(0, -12vh, 0) rotate(0deg);
              opacity: 0;
            }
            10% {
              opacity: 1;
            }
            100% {
              transform: translate3d(0, 120vh, 0) rotate(540deg);
              opacity: 0;
            }
          }

          @keyframes match-pop {
            0% {
              transform: scale(0.72) translateY(18px);
              opacity: 0;
            }
            70% {
              transform: scale(1.04) translateY(0);
              opacity: 1;
            }
            100% {
              transform: scale(1) translateY(0);
              opacity: 1;
            }
          }
        `}
      </style>

      <div className="pointer-events-none absolute inset-0 z-[120] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />

        {pieces.map((piece) => (
          <span
            key={piece.id}
            className="absolute top-[-10%] rounded-sm opacity-90"
            style={{
              left: piece.left,
              width: `${piece.size}px`,
              height: `${piece.size * 1.8}px`,
              backgroundColor: piece.color,
              transform: `rotate(${piece.rotate})`,
              animationName: "match-confetti-fall",
              animationTimingFunction: "linear",
              animationFillMode: "forwards",
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              boxShadow: "0 0 18px rgba(255,255,255,0.18)",
            }}
          />
        ))}

        <div
          className="relative z-10 flex flex-col items-center px-6 text-center"
          style={{
            animationName: "match-pop",
            animationDuration: "420ms",
            animationTimingFunction: "ease-out",
            animationFillMode: "forwards",
          }}
        >
          <div className="rounded-[32px] border border-white/15 bg-white/10 px-8 py-7 shadow-[0_25px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <p className="text-[12px] font-semibold uppercase tracking-[0.5em] text-white/70">
              Room mode
            </p>

            <h2 className="mt-3 bg-[linear-gradient(135deg,#ffffff_0%,#f6b544_35%,#6dd3ce_100%)] bg-clip-text text-5xl font-black uppercase tracking-[0.22em] text-transparent drop-shadow-[0_0_24px_rgba(246,181,68,0.35)] sm:text-7xl">
              MATCH
            </h2>

            <div className="mx-auto mt-4 h-px w-24 bg-white/20" />

            <p className="mt-4 text-sm text-white/80 sm:text-base">
              У вас одинаковый лайк
            </p>

            {movieTitle ? (
              <p className="mt-2 max-w-[320px] text-lg font-semibold text-white sm:text-xl">
                {movieTitle}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

const parseReco = (payload) => {
  const items = Array.isArray(payload)
    ? payload
    : payload?.recommendations ?? payload?.ids ?? [];

  if (!Array.isArray(items)) return [];

  return items
    .map((item) => {
      if (typeof item === "number") {
        return { movie_id: item, match_percent: null, debug: null };
      }

      if (item && Number.isFinite(Number(item.movie_id))) {
        return {
          movie_id: Number(item.movie_id),
          match_percent:
            typeof item.match_percent === "number" ? item.match_percent : null,
          debug: item.debug ?? null,
        };
      }

      return null;
    })
    .filter(Boolean);
};

function DashboardIconButton({
  active = false,
  alt,
  badge = 0,
  className = "",
  disabled = false,
  imageClassName = "",
  onClick,
  src,
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition duration-200 ${
        active
          ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)] shadow-[0_0_0_1px_rgba(246,181,68,0.12)]"
          : "border-white/10 bg-black/25 hover:border-white/20 hover:bg-white/[0.08]"
      } ${disabled ? "cursor-not-allowed opacity-60" : ""} ${className}`}
    >
      {badge > 0 ? (
        <span className="absolute -right-1 -top-1 min-w-[1.25rem] rounded-full bg-[color:var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-950">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
      <img src={src} alt={alt} className={`h-5 w-5 object-contain ${imageClassName}`} />
    </button>
  );
}

const controlButtonClass =
  "flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-black/30 transition duration-200 hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-45";

export default function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const { isDarkTheme, toggleTheme } = useTheme();
  const [excludedMovieIds, setExcludedMovieIds] = useState([]);
  const [processingRequestIds, setProcessingRequestIds] = useState([]);

  const [allMovies, setAllMovies] = useState([]);
  const [movieIds, setMovieIds] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [friends, setFriends] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [searchType, setSearchType] = useState("movies");
  const [movieResults, setMovieResults] = useState([]);
  const [userResults, setUserResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isFlipped, setIsFlipped] = useState(false);
  const [overlayAction, setOverlayAction] = useState("");
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isAnimating, setIsAnimating] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [activeRoom, setActiveRoom] = useState(null);
  const [roomPreviewIndex, setRoomPreviewIndex] = useState(null);
  const [roomConnectionState, setRoomConnectionState] = useState("offline");
  const [roomError, setRoomError] = useState("");
  const [isRoomBusy, setIsRoomBusy] = useState(false);
  const [flashMessage, setFlashMessage] = useState("");
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isRoomPanelOpen, setIsRoomPanelOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [matchCelebration, setMatchCelebration] = useState({
    visible: false,
    movieTitle: "",
    key: 0,
  });

  const celebrationTimeoutRef = useRef(null);
  const lastMatchEventRef = useRef("");

  const movieLookupRef = useRef(new Map());
  const searchRef = useRef(null);
  const socketRef = useRef(null);
  const runActionRef = useRef(null);
  const dragPointerIdRef = useRef(null);
  const dragStartRef = useRef(null);

  const dismissedSet = new Set(dismissedIds);
  const roomParticipants = activeRoom?.participants ?? [];
  const roomMovieIds = activeRoom?.movie_ids ?? [];
  const roomMatchIds = activeRoom?.match_movie_ids ?? [];

  const excludedSet = new Set(excludedMovieIds);

  const soloMovies = movieIds
    .map((movieId) => movieLookupRef.current.get(movieId))
    .filter(Boolean)
    .filter((movie) => !dismissedSet.has(movie.id) && !excludedSet.has(movie.id));

  const myRoomParticipant =
    roomParticipants.find((participant) => participant.user_id === currentUser?.id) ?? null;
  const roomMovies = roomMovieIds
    .map((movieId) => movieLookupRef.current.get(movieId))
    .filter(Boolean);
  const visibleIndex = activeRoom
    ? Math.min(
        roomPreviewIndex ?? myRoomParticipant?.progress ?? 0,
        Math.max(roomMovies.length - 1, 0),
      )
    : Math.min(currentIndex, Math.max(soloMovies.length - 1, 0));
  const currentMovie = activeRoom ? roomMovies[visibleIndex] : soloMovies[visibleIndex];
  const matchMovies = roomMatchIds
    .map((movieId) => movieLookupRef.current.get(movieId))
    .filter(Boolean);
  const partner =
    roomParticipants.find((participant) => participant.user_id !== currentUser?.id) ?? null;
  const searchItems = searchType === "movies" ? movieResults : userResults;
  const cardStyle = {
    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x / 24}deg)`,
    opacity: isAnimating ? 0.55 : 1,
  };
  const controlsDisabled = isLoading || Boolean(error) || !currentMovie;
  const roomButtonTitle = activeRoom ? `Комната ${activeRoom.code}` : "Создать сеанс";
  const roomButtonCaption = activeRoom
    ? partner
      ? `Вместе с ${partner.username}`
      : "Ожидание второго участника"
    : "Совместный свайп по инвайт коду";

  const refreshSocial = useCallback(async () => {
    const [nextFriends, nextNotifications] = await Promise.all([
      usersAPI.getFriends().catch(() => []),
      usersAPI.getNotifications().catch(() => []),
    ]);

    startTransition(() => {
      setFriends(nextFriends);
      setNotifications(nextNotifications);
    });
  }, []);

  const triggerMatchCelebration = useCallback((movieTitle = "") => {
    if (celebrationTimeoutRef.current) {
      window.clearTimeout(celebrationTimeoutRef.current);
    }

    setMatchCelebration({
      visible: true,
      movieTitle,
      key: Date.now(),
    });

    celebrationTimeoutRef.current = window.setTimeout(() => {
      setMatchCelebration((prev) => ({
        ...prev,
        visible: false,
      }));
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (celebrationTimeoutRef.current) {
        window.clearTimeout(celebrationTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;

    const load = async () => {
      setIsLoading(true);
      setError("");
      try {
        const [movies, nextFriends, nextNotifications] = await Promise.all([
          moviesAPI.getAllMovies(),
          usersAPI.getFriends().catch(() => []),
          usersAPI.getNotifications().catch(() => []),
        ]);
        let recoItems = [];
        let excludeMovieIds = [];

        try {
          const recoPayload = await moviesAPI.getRecommendations(currentUser.id);
          const parsed = parseRecoPayload(recoPayload);
          recoItems = parsed.recommendations;
          excludeMovieIds = parsed.excludeMovieIds;
        } catch (recoError) {
          console.warn(recoError);
        }

        const recoIds = recoItems.map((item) => item.movie_id);
        recoItems.forEach((item, index) => {
          const movie = movieLookupRef.current.get(item.movie_id);

          console.group(
            `Рекомендация #${index + 1}: ${movie?.title || item.movie_id} — ${
              item.match_percent ?? "?"
            }% совпадение`,
          );
          console.log("movie_id:", item.movie_id);
          console.log("match_percent:", item.match_percent);
          if (item.debug) {
            console.log("final_score:", item.debug.final_score);
            console.log("embedding_score:", item.debug.embedding_score);
            console.log("genre_score:", item.debug.genre_score);
            console.log("genre_bonus:", item.debug.genre_bonus);
            console.log("popularity_bonus:", item.debug.popularity_bonus);
            console.log("collaborative_bonus:", item.debug.collaborative_bonus);
            console.log("matched_genres:", item.debug.matched_genres);
            console.log("profile_signals_used:", item.debug.profile_signals_used);
            console.log("reason:", item.debug.reason);
          }
          console.groupEnd();
        });
        movieLookupRef.current = new Map(movies.map((movie) => [movie.id, movie]));
        const excludedSet = new Set(excludeMovieIds);

        const orderedIds = unique([
          ...recoIds.filter(
            (movieId) => movieLookupRef.current.has(movieId) && !excludedSet.has(movieId),
          ),
          ...movies
            .map((movie) => movie.id)
            .filter((movieId) => !excludedSet.has(movieId)),
        ]);
        if (!active) return;
        startTransition(() => {
          setAllMovies(movies);
          setMovieIds(orderedIds);
          setExcludedMovieIds(excludeMovieIds);
          setFriends(nextFriends);
          setNotifications(nextNotifications);
          setCurrentIndex(
            Number.parseInt(window.localStorage.getItem(indexKey(currentUser.id)) || "0", 10) || 0,
          );
          setDismissedIds([]);
        });
      } catch (loadError) {
        if (!active) return;
        console.error(loadError);
        setError(
          loadError.response?.data?.detail ||
            loadError.message ||
            "Не удалось загрузить рекомендации.",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || activeRoom) return;
    window.localStorage.setItem(indexKey(currentUser.id), String(currentIndex));
  }, [activeRoom, currentIndex, currentUser]);

  useEffect(() => {
    if (activeRoom) return;
    if (soloMovies.length === 0 && currentIndex !== 0) setCurrentIndex(0);
    if (currentIndex > soloMovies.length - 1) {
      setCurrentIndex(Math.max(soloMovies.length - 1, 0));
    }
  }, [activeRoom, currentIndex, soloMovies.length]);

  useEffect(() => {
    if (!flashMessage) return;
    const timeoutId = window.setTimeout(() => setFlashMessage(""), 2600);
    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  useEffect(() => {
    const handleOutsideSearch = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideSearch);
    return () => document.removeEventListener("mousedown", handleOutsideSearch);
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const intervalId = window.setInterval(() => {
      refreshSocial().catch((error) => {
        console.error("Не удалось автообновить уведомления:", error);
      });
    }, 5000); // обновление каждые 5 секунд

    return () => window.clearInterval(intervalId);
  }, [currentUser]);

  useEffect(() => {
    if (deferredSearchQuery.trim().length < 2) {
      setMovieResults([]);
      setUserResults([]);
      return;
    }
    let active = true;
    const timeoutId = window.setTimeout(async () => {
      try {
        if (searchType === "movies") {
          const results = await moviesAPI.getAllMovies(deferredSearchQuery.trim());
          if (active) startTransition(() => setMovieResults(results.slice(0, 8)));
        } else {
          const results = await usersAPI.searchUsers(deferredSearchQuery.trim());
          if (active) startTransition(() => setUserResults(results.slice(0, 8)));
        }
      } catch (searchError) {
        console.error(searchError);
      }
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [deferredSearchQuery, searchType]);

  useEffect(() => {
    if (!activeRoom?.code) return;

    const socket = new WebSocket(swipeRoomsAPI.buildSocketUrl(activeRoom.code));
    socketRef.current = socket;
    setRoomConnectionState("connecting");
    setRoomError("");

    socket.onopen = () => {
      setRoomConnectionState("live");
      socket.send(JSON.stringify({ type: "request_state" }));
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (payload.type === "room.error") {
          setRoomError(payload.detail || "Ошибка комнаты.");
          return;
        }

        if (payload.type !== "room.state" || !payload.room) return;

        startTransition(() => setActiveRoom(payload.room));

        const me = payload.room.participants?.find(
          (participant) => participant.user_id === currentUser?.id,
        );

        if (me) {
          setRoomPreviewIndex((preview) =>
            preview !== null && preview <= me.progress ? null : preview,
          );
        }

        if (payload.match_event?.movie_id) {
          const movie = movieLookupRef.current.get(payload.match_event.movie_id);
          const eventKey = `${payload.match_event.movie_id}-${payload.match_event.created_at || ""}`;

          if (lastMatchEventRef.current !== eventKey) {
            lastMatchEventRef.current = eventKey;
            triggerMatchCelebration(movie?.title || "");
          }

          setFlashMessage(movie ? `Мэтч: «${movie.title}»` : "Новый мэтч в комнате");
        }
      } catch (parseError) {
        console.error(parseError);
      }
    };

    socket.onerror = () => {
      setRoomConnectionState("offline");
      setRoomError("Live-синхронизация недоступна.");
    };

    socket.onclose = () => {
      if (socketRef.current === socket) socketRef.current = null;
      setRoomConnectionState("offline");
    };

    return () => {
      if (socketRef.current === socket) socketRef.current = null;
      socket.close();
    };
  }, [activeRoom?.code, currentUser?.id]);

  const runAction = (action) => {
    if (!currentMovie || isAnimating) return;
    if (action === "flip") {
      const nextFlipped = !isFlipped;
      console.log("flip clicked", { isFlipped, nextFlipped });
      setIsFlipped(nextFlipped);

      if (nextFlipped && currentMovie) {
        moviesAPI.trackDetailsOpen(currentMovie.id).catch((error) => {
          console.error(error);
        });
      }
      return;
    }
    if (action === "rewind") {
      setIsFlipped(false);
      if (activeRoom) {
        setRoomPreviewIndex((preview) =>
          Math.max((preview ?? myRoomParticipant?.progress ?? 0) - 1, 0),
        );
      } else {
        setCurrentIndex((index) => Math.max(index - 1, 0));
      }
      return;
    }
    setOverlayAction(action);
    setIsAnimating(true);
    setDragOffset(
      action === "like"
        ? { x: 360, y: -60 }
        : action === "dislike"
          ? { x: -360, y: -60 }
          : { x: 0, y: -420 },
    );
    window.setTimeout(() => {
      commitAction(action);
      setDragOffset({ x: 0, y: 0 });
      setOverlayAction("");
      setIsAnimating(false);
      setIsFlipped(false);
    }, 260);
  };

  runActionRef.current = runAction;

  useEffect(() => {
    const handleKeyboard = (event) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const shortcuts = {
        ArrowLeft: "dislike",
        ArrowRight: "like",
        ArrowUp: "skip",
        ArrowDown: "rewind",
        " ": "flip",
        i: "flip",
        I: "flip",
      };

      const action = shortcuts[event.key];
      if (!action) return;

      event.preventDefault();
      runActionRef.current?.(action);
    };

    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, []);

  const roomSendSwipe = (movieId, reaction) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setRoomError("Комната пока не подключена к live-режиму.");
      return false;
    }
    socket.send(JSON.stringify({ type: "swipe", movie_id: movieId, reaction }));
    return true;
  };

  const commitAction = async (action) => {
    if (!currentMovie) return;

    if (activeRoom) {
      if (["like", "dislike", "skip"].includes(action)) {
        moviesAPI.sendFeedback(currentMovie.id, action).catch((feedbackError) => {
          console.error(feedbackError);
        });
      }

      if (roomSendSwipe(currentMovie.id, action)) {
        setRoomPreviewIndex(null);
      }
      return;
    }

    if (["like", "dislike", "skip"].includes(action)) {
      setExcludedMovieIds((items) => unique([...items, currentMovie.id]));

      try {
        await moviesAPI.sendFeedback(currentMovie.id, action);
      } catch (feedbackError) {
        console.error(feedbackError);
      }
    }

    if (action === "like" || action === "dislike") {
      setDismissedIds((items) => unique([...items, currentMovie.id]));
      return;
    }

    if (action === "skip") {
      setDismissedIds((items) => unique([...items, currentMovie.id]));
      setCurrentIndex((index) =>
        soloMovies.length > 1 ? Math.min(index + 1, soloMovies.length - 1) : 0,
      );
    }
  };

  const handlePointerDown = (event) => {
    if (event.target.closest("button")) return;
    if (isFlipped || isAnimating || !currentMovie) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    dragPointerIdRef.current = event.pointerId;
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (dragPointerIdRef.current !== event.pointerId || !dragStartRef.current) return;
    setDragOffset({
      x: event.clientX - dragStartRef.current.x,
      y: event.clientY - dragStartRef.current.y,
    });
  };

  const handlePointerUp = (event) => {
    if (dragPointerIdRef.current !== event.pointerId || !dragStartRef.current) return;
    const x = event.clientX - dragStartRef.current.x;
    const y = event.clientY - dragStartRef.current.y;
    dragPointerIdRef.current = null;
    dragStartRef.current = null;
    if (Math.abs(x) > Math.abs(y) && Math.abs(x) > 110) {
      runAction(x > 0 ? "like" : "dislike");
      return;
    }
    if (y < -120) {
      runAction("skip");
      return;
    }
    if (y > 120) {
      runAction("rewind");
      return;
    }
    setDragOffset({ x: 0, y: 0 });
  };

  const selectMovie = (movieId) => {
    setSearchQuery("");
    setSearchOpen(false);
    if (activeRoom) {
      const index = roomMovies.findIndex((movie) => movie.id === movieId);
      if (index !== -1) setRoomPreviewIndex(index);
      return;
    }
    const index = soloMovies.findIndex((movie) => movie.id === movieId);
    if (index !== -1) {
      setCurrentIndex(index);
      setIsFlipped(false);
      return;
    }
    if (movieLookupRef.current.has(movieId)) {
      startTransition(() => {
        setMovieIds((items) => unique([movieId, ...items]));
        setCurrentIndex(0);
      });
    }
  };

  const selectUser = (userId) => {
    setSearchQuery("");
    setSearchOpen(false);
    navigate(`/profile/${userId}`, {
      state: { backgroundLocation: location },
    });
  };

  const respondToFriendRequest = async (requestId, action, notificationId) => {
    if (!requestId) return;

    setProcessingRequestIds((prev) => unique([...prev, requestId]));

    if (notificationId) {
      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                friend_request_id: null,
                request_status: action === "accept" ? "accepted" : "rejected",
              }
            : notification,
        ),
      );
    }

    try {
      await usersAPI.respondToFriendRequest(requestId, action);

      if (notificationId) {
        await usersAPI.markNotificationRead(notificationId).catch(() => {});
      }

      await refreshSocial();
      setFlashMessage(action === "accept" ? "Запрос принят" : "Запрос отклонен");
    } catch (requestError) {
      console.error(requestError);

      if (notificationId) {
        setNotifications((prev) =>
          prev.map((notification) =>
            notification.id === notificationId
              ? {
                  ...notification,
                  friend_request_id: requestId,
                  request_status: undefined,
                }
              : notification,
          ),
        );
      }

      setFlashMessage(requestError.response?.data?.detail || "Не удалось обработать запрос");
    } finally {
      setProcessingRequestIds((prev) => prev.filter((id) => id !== requestId));
    }
  };

  const createRoom = async () => {
    setIsRoomBusy(true);
    setRoomError("");
    setIsRoomPanelOpen(true);
    try {
      const room = await swipeRoomsAPI.createRoom();
      startTransition(() => {
        setActiveRoom(room);
        setRoomPreviewIndex(null);
        setRoomCodeInput("");
      });
      setFlashMessage("Комната создана");
    } catch (createError) {
      console.error(createError);
      setRoomError(createError.response?.data?.detail || "Не удалось создать комнату.");
    } finally {
      setIsRoomBusy(false);
    }
  };

  const joinRoom = async () => {
    if (!roomCodeInput.trim()) return;
    setIsRoomBusy(true);
    setRoomError("");
    setIsRoomPanelOpen(true);
    try {
      const room = await swipeRoomsAPI.joinRoom(roomCodeInput.trim());
      startTransition(() => {
        setActiveRoom(room);
        setRoomPreviewIndex(null);
      });
      setFlashMessage(`Вы вошли в комнату ${room.code}`);
    } catch (joinError) {
      console.error(joinError);
      setRoomError(joinError.response?.data?.detail || "Не удалось войти в комнату.");
    } finally {
      setIsRoomBusy(false);
    }
  };

  const leaveRoom = () => {
    if (socketRef.current) socketRef.current.close();
    socketRef.current = null;
    setActiveRoom(null);
    setRoomConnectionState("offline");
    setRoomPreviewIndex(null);
    setRoomError("");
    setRoomCodeInput("");
    setIsFlipped(false);
    setFlashMessage("Вы вышли из комнаты");
  };

  const copyRoomCode = async () => {
    if (!activeRoom?.code) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setFlashMessage(`Код ${activeRoom.code} скопирован`);
    } catch (copyError) {
      console.error(copyError);
      setFlashMessage("Не удалось скопировать код");
    }
  };

  const toggleNotifications = () => {
    setIsNotificationsOpen((value) => !value);
    setIsFriendsOpen(false);
    setIsRoomPanelOpen(false);
    setIsSettingsOpen(false);
  };

  const toggleFriends = () => {
    setIsFriendsOpen((value) => !value);
    setIsNotificationsOpen(false);
    setIsRoomPanelOpen(false);
    setIsSettingsOpen(false);
  };

  const toggleSettings = () => {
    setIsSettingsOpen((value) => !value);
    setIsNotificationsOpen(false);
    setIsFriendsOpen(false);
  };

  const handleRoomTrigger = () => {
    setIsNotificationsOpen(false);
    setIsFriendsOpen(false);
    setIsSettingsOpen(false);
    setIsRoomPanelOpen((value) => !value);
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_left,rgba(246,181,68,0.18),transparent_26%),radial-gradient(circle_at_top_right,rgba(109,211,206,0.12),transparent_22%),linear-gradient(180deg,rgba(6,12,21,0.98),rgba(7,14,25,1))]" />
      <div className="absolute inset-0 -z-10 opacity-35 mix-blend-screen soft-grid" />

      <MatchCelebrationOverlay
        visible={matchCelebration.visible}
        movieTitle={matchCelebration.movieTitle}
        animationKey={matchCelebration.key}
      />

      <div className="mx-auto min-h-screen max-w-[1600px] p-3 sm:p-2.5">
        <div className="relative min-h-[calc(100vh-1.5rem)] overflow-hidden rounded-[34px] border border-white/10 bg-[rgba(7,13,24,0.72)] shadow-[0_32px_120px_rgba(3,8,18,0.55)] backdrop-blur-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(246,181,68,0.08),transparent_18%),radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.07),transparent_20%)]" />
          <div className="absolute inset-y-0 left-0 z-50 hidden w-[78px] border-r border-white/10 bg-black/15 lg:flex lg:flex-col lg:items-center lg:py-5">
            <DashboardIconButton
              active={isRoomPanelOpen || Boolean(activeRoom)}
              alt="Создать сеанс"
              disabled={isRoomBusy}
              onClick={handleRoomTrigger}
              src={fireImg}
              className="h-12 w-12"
              imageClassName="h-5 w-5"
            />

            <div className="mt-5 flex flex-col items-center gap-3">
              <DashboardIconButton
                active={isFriendsOpen}
                alt="Friends"
                badge={friends.length}
                onClick={toggleFriends}
                src={friendListImg}
              />
            </div>

            <div className="mt-auto flex flex-col items-center gap-3">
              <DashboardIconButton
                active={isSettingsOpen}
                alt="Settings"
                onClick={toggleSettings}
                src={settingsImg}
              />
            </div>
          </div>

          <div className="relative z-30 flex flex-col gap-4 p-4 lg:block lg:p-0">
            <div className="flex items-start justify-between gap-3 lg:absolute lg:left-[102px] lg:top-5 lg:w-auto lg:items-center">
              {/* <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  disabled={isRoomBusy}
                  onClick={handleRoomTrigger}
                  className="panel flex min-w-0 items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[18px] bg-[color:var(--accent-soft)]">
                    <img src={fireImg} alt="Room" className="h-5 w-5 object-contain" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] uppercase tracking-[0.22em] text-soft">
                      Совместный свайп
                    </span>
                    <span className="block truncate text-sm font-semibold">{roomButtonTitle}</span>
                    <span className="mt-0.5 block truncate text-xs text-soft">
                      {isRoomBusy ? "Создаём комнату..." : roomButtonCaption}
                    </span>
                  </span>
                </button>
              </div> */}

              <div className="flex items-center gap-3 lg:hidden">
                <DashboardIconButton
                  active={isNotificationsOpen}
                  alt="Notifications"
                  badge={notifications.length}
                  onClick={toggleNotifications}
                  src={bellimg}
                />
                <DashboardIconButton
                  alt="Profile"
                  onClick={() =>
                    navigate(`/profile/${currentUser?.id}`, {
                      state: { backgroundLocation: location },
                    })
                  }
                  src={accountbuttonimg}
                />
              </div>
            </div>

            <div
              ref={searchRef}
              className="relative lg:absolute lg:left-1/2 lg:top-5 lg:w-[min(520px,40vw)] lg:-translate-x-1/2"
            >
              <div className="rounded-full border border-white/10 bg-black/25 px-4 py-3 shadow-[0_10px_40px_rgba(2,8,20,0.28)] backdrop-blur-xl">
                <input
                  className="w-full bg-transparent text-sm outline-none placeholder:text-soft"
                  placeholder="Поиск фильмов и пользователей"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => searchQuery.trim().length > 1 && setSearchOpen(true)}
                />
              </div>

              {searchOpen && searchQuery.trim().length > 1 ? (
                <div className="panel-strong absolute inset-x-0 top-[calc(100%+0.75rem)] z-30 overflow-hidden p-3">
                  <div className="mb-3 flex gap-2">
                    <button
                      type="button"
                      className={`rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${
                        searchType === "movies"
                          ? "bg-[color:var(--accent)] text-slate-950"
                          : "bg-white/[0.05] text-soft"
                      }`}
                      onClick={() => setSearchType("movies")}
                    >
                      Фильмы
                    </button>
                    <button
                      type="button"
                      className={`rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${
                        searchType === "users"
                          ? "bg-[color:var(--accent)] text-slate-950"
                          : "bg-white/[0.05] text-soft"
                      }`}
                      onClick={() => setSearchType("users")}
                    >
                      Пользователи
                    </button>
                  </div>

                  <div className="scrollbar-subtle max-h-72 space-y-2 overflow-y-auto pr-1">
                    {searchItems.length > 0 ? (
                      searchItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3 text-left transition hover:bg-white/[0.06]"
                          onClick={() =>
                            searchType === "movies" ? selectMovie(item.id) : selectUser(item.id)
                          }
                        >
                          {searchType === "movies" ? (
                            item.poster_url ? (
                              <img
                                src={item.poster_url}
                                alt={item.title}
                                className="h-14 w-10 rounded-xl object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-xs text-soft">
                                FILM
                              </div>
                            )
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] text-sm font-semibold">
                              {(item.username || "?").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {searchType === "movies" ? item.title : item.username}
                            </p>
                            <p className="mt-1 truncate text-xs text-soft">
                              {searchType === "movies"
                                ? `${item.release_year || "Без даты"} · открыть в ленте`
                                : "Перейти в профиль"}
                            </p>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-soft">
                        Ничего не найдено.
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="hidden lg:absolute lg:right-5 lg:top-5 lg:flex lg:items-center lg:gap-3">
              <DashboardIconButton
                active={isNotificationsOpen}
                alt="Notifications"
                badge={notifications.length}
                onClick={toggleNotifications}
                src={bellimg}
              />
              <DashboardIconButton
                alt="Profile"
                onClick={() =>
                  navigate(`/profile/${currentUser?.id}`, {
                    state: { backgroundLocation: location },
                  })
                }
                src={accountbuttonimg}
              />
            </div>
          </div>

          {isFriendsOpen ? (
            <div className="absolute left-4 w-full max-w-sm top-[8.4rem] z-40 w-[min(420px,calc(100%-2rem))] transition duration-300 lg:left-[96px] lg:top-[5.75rem]">
              <div className="panel scrollbar-subtle max-h-[calc(100vh-10rem)] overflow-y-auto rounded-[28px] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-soft">Друзья</p>
                    <h2 className="display-title mt-2 text-2xl font-semibold">Список друзей</h2>
                  </div>
                  <button
                    type="button"
                    className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
                    onClick={() => setIsFriendsOpen(false)}
                  >
                    Закрыть
                  </button>
                </div>

                <div className="mt-5 space-y-3">
                  {friends.length > 0 ? (
                    friends.map((friend) => (
                      <button
                        key={friend.id}
                        type="button"
                        className="flex w-full items-center gap-3 rounded-[22px] border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:bg-white/[0.06]"
                        onClick={() =>
                          navigate(`/profile/${friend.id}`, {
                            state: { backgroundLocation: location },
                          })
                        }
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-sm font-semibold">
                          {(friend.username || "?").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{friend.username}</p>
                          <p className="mt-1 truncate text-xs text-soft">Открыть профиль</p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="rounded-[22px] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-soft">
                      Добавьте друзей через поиск, чтобы звать их в совместный режим.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {isRoomPanelOpen ? (
            <div className="absolute left-4 top-[1.7rem] z-40 w-[min(400px,calc(100%-2rem))] transition duration-300 lg:left-[96px] ">
              <div className="scrollbar-subtle max-h-[calc(100vh-5rem)] overflow-y-auto pr-1">
                <SwipeRoomPanel
                  activeRoom={activeRoom}
                  connectionState={roomConnectionState}
                  currentUserId={currentUser?.id}
                  errorMessage={roomError}
                  isBusy={isRoomBusy}
                  matchMovies={matchMovies}
                  onCopyCode={copyRoomCode}
                  onCreateRoom={createRoom}
                  onJoinRoom={joinRoom}
                  onLeaveRoom={leaveRoom}
                  roomCodeInput={roomCodeInput}
                  setRoomCodeInput={setRoomCodeInput}
                />
              </div>
            </div>
          ) : null}

          {isNotificationsOpen ? (
            <div className="absolute right-4 top-[8.4rem] z-40 w-[min(390px,calc(100%-2rem))] transition duration-300 lg:top-[5.75rem]">
              <div className="panel scrollbar-subtle max-h-[calc(100vh-10rem)] overflow-y-auto rounded-[28px] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-soft">Уведомления</p>
                    <h2 className="display-title mt-2 text-2xl font-semibold">Входящие</h2>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
                      onClick={() => setIsNotificationsOpen(false)}
                    >
                      Закрыть
                    </button>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  {notifications.length > 0 ? (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className="rounded-[22px] border border-white/10 bg-white/[0.03] p-4"
                      >
                        <p className="text-sm leading-6">{notification.message}</p>
                        {notification.type === "friend_request" ? (
                          notification.friend_request_id ? (
                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                disabled={processingRequestIds.includes(notification.friend_request_id)}
                                className="rounded-full bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={() =>
                                  respondToFriendRequest(
                                    notification.friend_request_id,
                                    "accept",
                                    notification.id,
                                  )
                                }
                              >
                                {processingRequestIds.includes(notification.friend_request_id)
                                  ? "Обработка..."
                                  : "Принять"}
                              </button>
                              <button
                                type="button"
                                disabled={processingRequestIds.includes(notification.friend_request_id)}
                                className="rounded-full bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={() =>
                                  respondToFriendRequest(
                                    notification.friend_request_id,
                                    "reject",
                                    notification.id,
                                  )
                                }
                              >
                                {processingRequestIds.includes(notification.friend_request_id)
                                  ? "Обработка..."
                                  : "Отклонить"}
                              </button>
                            </div>
                          ) : notification.request_status ? (
                            <div className="mt-4">
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-soft">
                                {notification.request_status === "accepted" ? "Запрос принят" : "Запрос отклонён"}
                              </span>
                            </div>
                          ) : null
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[22px] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-soft">
                      Новых уведомлений пока нет.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <div className="relative flex min-h-[calc(100vh-12rem)] items-center justify-center px-4 pb-28 pt-4 sm:px-6 sm:pb-32 lg:min-h-[calc(100vh-1.5rem)] lg:px-28 lg:pb-8 lg:pt-[7.75rem] xl:px-36">
            <div className="relative z-10 flex w-full items-center justify-center">
              {isLoading ? (
                <div className="panel-strong flex aspect-[0.72] w-full max-w-[520px] items-center justify-center px-8 text-center">
                  <div>
                    <p className="display-title text-3xl font-semibold">Загружаем фильмы</p>
                    <p className="mt-4 text-sm leading-6 text-soft">
                      Подготавливаем карточки и рекомендации.
                    </p>
                  </div>
                </div>
              ) : error ? (
                <div className="panel-strong flex aspect-[0.72] w-full max-w-[520px] items-center justify-center px-8 text-center">
                  <div>
                    <p className="display-title text-3xl font-semibold">Что-то пошло не так</p>
                    <p className="mt-4 text-sm leading-6 text-soft">{error}</p>
                  </div>
                </div>
              ) : (
                <MovieCard
                  movie={currentMovie}
                  isFlipped={isFlipped}
                  modeLabel={activeRoom ? `Room ${activeRoom.code}` : "Personal"}
                  onAdultReveal={() => {}}
                  onFlip={() => runAction("flip")}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  overlayAction={overlayAction}
                  isGuarded={false}
                  style={cardStyle}
                />
              )}
            </div>

            <div className="absolute bottom-5 left-4 right-4 z-20 lg:hidden">
              <div className="panel flex items-center justify-center gap-2 px-3 py-3">
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("dislike")}
                  className={`${controlButtonClass} h-12 w-12`}
                >
                  <img src={dislikeActionImg} alt="Dislike" className="h-5 w-5 object-contain" />
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("rewind")}
                  className={`${controlButtonClass} h-12 w-12`}
                >
                  <img src={downActionImg} alt="Back" className="h-5 w-5 object-contain" />
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("flip")}
                  className={`${controlButtonClass} h-12 w-12`}
                >
                  <img src={infoActionImg} alt="Info" className="h-5 w-5 object-contain" />
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("skip")}
                  className={`${controlButtonClass} h-12 w-12`}
                >
                  <img src={skipActionImg} alt="Skip" className="h-5 w-5 object-contain" />
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("like")}
                  className={`${controlButtonClass} h-12 w-12`}
                >
                  <img src={likeActionImg} alt="Like" className="h-5 w-5 object-contain" />
                </button>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-y-0 right-5 hidden lg:flex lg:flex-col lg:items-end lg:justify-center z-20">
            <div className="pointer-events-auto mr-0 flex flex-col items-center gap-3">
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("skip")}
                className={controlButtonClass}
              >
                <img src={skipActionImg} alt="Skip" className="h-5 w-5 object-contain" />
              </button>
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("like")}
                className={controlButtonClass}
              >
                <img src={likeActionImg} alt="Like" className="h-6 w-6 object-contain" />
              </button>
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("dislike")}
                className={controlButtonClass}
              >
                <img src={dislikeActionImg} alt="Dislike" className="h-6 w-6 object-contain" />
              </button>
              {/* <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("flip")}
                className={controlButtonClass}
              >
                <img src={infoActionImg} alt="Info" className="h-6 w-6 object-contain" />
              </button> */}
            </div>

            {/* <div className="pointer-events-auto absolute right-0 flex flex-col items-center gap-3">
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("skip")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-black/25 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <img src={skipActionImg} alt="Skip" className="h-5 w-5 object-contain" />
              </button>
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("rewind")}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-black/25 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <img src={downActionImg} alt="Back" className="h-5 w-5 object-contain" />
              </button>
            </div> */}
          </div>

          {/* <div className="absolute bottom-5 left-4 z-20 hidden max-w-[340px] lg:block lg:left-[102px]">
            <div className="panel px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.22em] text-soft">
                {activeRoom ? "Совместный режим" : "Solo режим"}
              </p>
              <h2 className="display-title mt-2 text-2xl font-semibold">
                {currentMovie?.title || "Лента закончилась"}
              </h2>
              <p className="mt-3 text-sm leading-6 text-soft">
                {activeRoom
                  ? partner
                    ? `Вы свайпаете вместе с ${partner.username}.`
                    : "Комната уже создана. Поделитесь invite code со вторым участником."
                  : `В каталоге ${allMovies.length} фильмов, и сейчас показываются все без возрастного фильтра.`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs uppercase tracking-[0.18em] text-soft">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  Позиция {currentMovie ? visibleIndex + 1 : 0}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  Друзей {friends.length}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  Мэтчей {matchMovies.length}
                </span>
              </div>
            </div>
          </div> */}

          {flashMessage ? (
            <div className="absolute bottom-5 right-4 z-40 lg:right-5">
              <div className="rounded-full border border-emerald-500/20 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100 shadow-[0_10px_40px_rgba(5,16,28,0.32)]">
                {flashMessage}
              </div>
            </div>
          ) : null}

          {isSettingsOpen ? (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/58 p-4 backdrop-blur-sm">
              <div className="panel-strong w-full max-w-md p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-soft">Настройки</p>
                    <h2 className="display-title mt-2 text-3xl font-semibold">Профиль и тема</h2>
                  </div>
                  <button
                    type="button"
                    className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
                    onClick={() => setIsSettingsOpen(false)}
                  >
                    Закрыть
                  </button>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-soft">Пользователь</p>
                    <p className="mt-2 text-lg font-semibold">
                      {currentUser?.username ? `@${currentUser.username}` : "Не определен"}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-4 text-left transition hover:bg-white/[0.06]"
                    onClick={toggleTheme}
                  >
                    <span>
                      <span className="block text-sm font-semibold">Тема интерфейса</span>
                      <span className="mt-1 block text-xs text-soft">
                        {isDarkTheme ? "Сейчас активна темная тема" : "Сейчас активна светлая тема"}
                      </span>
                    </span>
                    <span className="rounded-full bg-white/[0.06] px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em]">
                      {isDarkTheme ? "Light" : "Dark"}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-4 text-left transition hover:bg-white/[0.06]"
                    onClick={() =>
                      navigate(`/profile/${currentUser?.id}`, {
                        state: { backgroundLocation: location },
                      })
                    }
                  >
                    <span>
                      <span className="block text-sm font-semibold">Открыть профиль</span>
                      <span className="mt-1 block text-xs text-soft">
                        Перейти на страницу пользователя
                      </span>
                    </span>
                    <span className="rounded-full bg-white/[0.06] px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em]">
                      Open
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  className="mt-6 flex w-full items-center justify-center rounded-[24px] bg-rose-500 px-4 py-4 text-sm font-semibold text-white transition hover:brightness-105"
                  onClick={async () => {
                    await logout();
                    navigate("/login");
                  }}
                >
                  Выйти из аккаунта
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      </div>
    </div>
  );
}
