const formatTime = (value) => {
  if (!value) {
    return "";
  }

  return new Date(value).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const describeEvent = (event, currentUserId) => {
  if (!event) {
    return "";
  }

  const actor = event.user_id === currentUserId ? "Вы" : event.username || "Участник";

  switch (event.type) {
    case "created":
      return `${actor} создали комнату`;
    case "joined":
      return `${actor} присоединились к комнате`;
    case "rejoined":
      return `${actor} снова в эфире`;
    case "presence":
      return `${actor} подключились к live-свайпу`;
    case "offline":
      return `${actor} вышли из live-сессии`;
    case "match":
      return `${actor} оформили совпадение по фильму`;
    case "swipe":
      if (event.reaction === "like") {
        return `${actor} поставили лайк`;
      }
      if (event.reaction === "dislike") {
        return `${actor} отклонили фильм`;
      }
      return `${actor} пропустили фильм`;
    default:
      return `${actor} обновили комнату`;
  }
};

export default function SwipeRoomPanel({
  activeRoom,
  connectionState,
  currentUserId,
  errorMessage,
  isBusy,
  matchMovies,
  onCopyCode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  roomCodeInput,
  setRoomCodeInput,
}) {
  const statusColor =
    connectionState === "live"
      ? "bg-emerald-400"
      : connectionState === "connecting"
        ? "bg-amber-400"
        : "bg-slate-500";

  return (
    <section className="panel w-full max-w-sm p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-soft">Совместный свайп</p>
          <h2 className="display-title mt-2 text-2xl font-semibold">ROOM MODE</h2>
        </div>
        <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs uppercase tracking-[0.18em] text-soft">
          <span className={`h-2.5 w-2.5 rounded-full ${statusColor}`} />
          {connectionState === "live"
            ? "Live"
            : connectionState === "connecting"
              ? "Syncing"
              : "Offline"}
        </span>
      </div>

      {!activeRoom ? (
        <>
          <p className="mt-4 text-sm leading-6 text-soft">
            Создайте комнату, поделитесь инвайт кодом с другом и свайпайте одну ленту вдвоем.
          </p>

          <div className="mt-5 flex flex-col gap-3">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-1">
              <div className="flex items-center gap-2">
                <input
                  className="w-full bg-transparent px-4 py-3 text-sm outline-none placeholder:text-soft"
                  placeholder="Введите инвайт код"
                  value={roomCodeInput}
                  onChange={(event) => setRoomCodeInput(event.target.value.toUpperCase())}
                />
                <button
                  type="button"
                  className="rounded-[20px] bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isBusy || roomCodeInput.trim().length < 4}
                  onClick={onJoinRoom}
                >
                  Войти
                </button>
              </div>
            </div>

            <button
              type="button"
              className="rounded-[24px] bg-[color:var(--accent)] px-5 py-4 text-left text-sm font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isBusy}
              onClick={onCreateRoom}
            >
              Создать комнату
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mt-5 rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-soft">Invite code</p>
                <p className="display-title mt-2 text-3xl font-semibold tracking-[0.08em]">
                  {activeRoom.code}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.06]"
                  onClick={onCopyCode}
                >
                  Скопировать
                </button>
                <button
                  type="button"
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
                  onClick={onLeaveRoom}
                >
                  Выйти
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-soft">Участники</p>
              <div className="mt-4 grid gap-3">
                {activeRoom.participants.map((participant) => (
                  <div
                    key={participant.user_id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/10 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {participant.user_id === currentUserId ? "Вы" : participant.username}
                        {participant.is_host ? " · host" : ""}
                      </p>
                      <p className="mt-1 text-xs text-soft">
                        {participant.connected ? "Подключен" : "Не в сети"} ·
                        {" "}
                        {participant.swipes_count} реакций
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs uppercase tracking-[0.2em] text-soft">Прогресс</p>
                      <p className="mt-1 text-sm font-semibold">
                        {participant.progress}/{activeRoom.movie_ids.length}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.2em] text-soft">Совпадения</p>
                <p className="text-sm font-semibold">{activeRoom.match_movie_ids.length}</p>
              </div>
              <div className="mt-4 grid gap-3">
                {matchMovies.length > 0 ? (
                  matchMovies.slice(0, 4).map((movie) => (
                    <div
                      key={movie.id}
                      className="rounded-2xl border border-emerald-500/20 bg-emerald-500/8 px-4 py-3"
                    >
                      <p className="text-sm font-semibold">{movie.title}</p>
                      <p className="mt-1 text-xs text-soft">{movie.release_year || "Без даты"}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-soft">
                    Пока без мэтчей. Когда оба участника лайкнут один фильм, он появится здесь.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-soft">Live-лента</p>
              <div className="scrollbar-subtle mt-4 max-h-70 space-y-3 overflow-y-auto pr-1">
                {activeRoom.recent_events.length > 0 ? (
                  activeRoom.recent_events.map((event, index) => (
                    <div
                      key={`${event.type}-${event.movie_id ?? "none"}-${event.created_at}-${index}`}
                      className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm leading-6">{describeEvent(event, currentUserId)}</p>
                        <span className="shrink-0 text-xs text-soft">
                          {formatTime(event.created_at)}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-soft">Как только в комнате появятся действия, здесь начнется live-история.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {errorMessage ? (
        <div className="mt-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {errorMessage}
        </div>
      ) : null}
    </section>
  );
}
