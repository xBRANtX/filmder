const overlayStyles = {
  like: "border-emerald-400/60 bg-emerald-500/15 text-emerald-200",
  dislike: "border-rose-400/60 bg-rose-500/15 text-rose-200",
  skip: "border-sky-400/60 bg-sky-500/15 text-sky-100",
};

const shorten = (value, maxLength) => {
  if (!value) return "";

  const text = String(value).trim();
  if (text.length <= maxLength) return text;

  return `${text.slice(0, maxLength).trimEnd()}…`;
};

const formatGenre = (genre) => {
  const value = typeof genre === "string" ? genre : genre?.genre;
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const formatRating = (value) => {
  return typeof value === "number" ? value.toFixed(1) : "N/A";
};

const formatCountry = (value) => {
  if (!value) return "Страна не указана";

  if (Array.isArray(value)) {
    const firstCountry = value[0];
    if (typeof firstCountry === "string") return firstCountry.trim() || "Страна не указана";
    return firstCountry?.country?.trim() || "Страна не указана";
  }

  const text = String(value).trim();
  if (!text) return "Страна не указана";

  return text.split(",")[0].trim();
};

export default function MovieCard({
  movie,
  isFlipped,
  overlayAction,
  style,
  modeLabel,
  isGuarded,
  onAdultReveal,
  onFlip,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}) {
  if (!movie) {
    return (
      <div className="panel-strong flex aspect-[0.72] w-full max-w-[520px] items-center justify-center px-8 text-center">
        <div>
          <p className="display-title text-3xl font-semibold">Лента закончилась</p>
          <p className="mt-4 text-sm leading-6 text-soft">
            Обновите рекомендации, создайте совместную комнату или выберите другой фильм через поиск.
          </p>
        </div>
      </div>
    );
  }

  const posterBackground = movie.poster_url
    ? `linear-gradient(180deg, rgba(4, 10, 20, 0.08) 0%, rgba(4, 10, 20, 0.76) 68%, rgba(4, 10, 20, 0.94) 100%), url(${movie.poster_url})`
    : "linear-gradient(160deg, rgba(246, 181, 68, 0.28), rgba(7, 17, 31, 0.92) 45%, rgba(37, 121, 124, 0.72) 100%)";

  const genres = movie.genres?.slice(0, 3).map(formatGenre).filter(Boolean) ?? [];
  const overlayClassName = overlayAction ? overlayStyles[overlayAction] : "";
  const shortDescription = shorten(
    movie.overview || movie.description || "Описание пока отсутствует.",
    180
  );

  const swipeTransform = style?.transform ?? "";
  const cardTransform = isFlipped
    ? `${swipeTransform} rotateY(180deg)`
    : swipeTransform;

  const cardOuterStyle = {
    ...style,
  };

  const cardInnerStyle = {
    transform: cardTransform.trim(),
    transformStyle: "preserve-3d",
    transition: "transform 0.5s ease-out",
    width: "100%",
    height: "100%",
    position: "relative",
    borderRadius: "32px",
  };

  const faceStyle = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
    borderRadius: "32px",
    overflow: "hidden",
  };

  const backStyle = {
    ...faceStyle,
    transform: "rotateY(180deg)",
    background: "rgba(7,12,22,0.96)",
    overflow: "hidden",
  };

  return (
    <div className="select-none relative aspect-[0.72] w-full max-w-[520px] [perspective:1800px]">

      <div
        style={cardOuterStyle}
        className="relative h-full w-full"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div style={cardInnerStyle}>
          {/* FRONT */}
          <div
            style={faceStyle}
            className="border border-white/10 shadow-[0_32px_80px_rgba(2,8,20,0.45)]"
          >
            <div
              className={`relative flex h-full flex-col justify-between p-6 sm:p-7 ${
                isGuarded ? "blur-xl" : ""
              }`}
              style={{
                backgroundImage: posterBackground,
                backgroundPosition: "center",
                backgroundSize: "cover",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80">
                  {modeLabel}
                </span>

                <div className="rounded-full border border-white/15 bg-black/25 px-3 py-1 text-xs text-white/70">
                  {movie.release_year || "—"}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap gap-2">
                  {genres.map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full border border-white/15 bg-black/25 px-3 py-1 text-xs font-medium text-white/80"
                    >
                      {genre}
                    </span>
                  ))}
                </div>

                <h2 className="display-title mt-5 max-w-[12ch] text-4xl font-semibold leading-[0.95] text-white sm:text-5xl">
                  {movie.title}
                </h2>

                <p className="mt-4 max-w-xl text-sm leading-6 text-white/78 sm:text-base">
                  {shortDescription}
                </p>

                <div className="mt-6 flex flex-wrap gap-3 text-sm text-white/90">
                  <span className="rounded-full border border-white/15 bg-black/25 px-3 py-1">
                    КП {formatRating(movie.kp_rating)}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black/25 px-3 py-1">
                    IMDb {formatRating(movie.imdb_rating)}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black/25 px-3 py-1">
                    {formatCountry(movie.country)}
                  </span>
                </div>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-6 pb-6 pt-16">
              <p className="max-w-[70%] text-xs uppercase tracking-[0.24em] text-white/65">
                
              </p>

              <button
                type="button"
                className="relative z-[100] rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onFlip();
                }}
              >
                Подробнее
              </button>
            </div>

            {isGuarded ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 px-8 text-center">
                <p className="display-title text-3xl font-semibold text-white">18+</p>
                <p className="max-w-sm text-sm leading-6 text-white/75">
                  Этот фильм скрыт фильтром возраста. Откройте карточку только если уверены, что хотите продолжить.
                </p>
                <button
                  type="button"
                  className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105"
                  onClick={onAdultReveal}
                >
                  Показать карточку
                </button>
              </div>
            ) : null}
          </div>

          {/* BACK */}
          <div
            style={backStyle}
            className="border border-white/10 p-6 shadow-[0_32px_80px_rgba(2,8,20,0.45)] sm:p-7"
          >
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-soft">Полная информация</p>
                  <h3 className="display-title mt-3 text-3xl font-semibold text-white">
                    {movie.title}
                  </h3>
                </div>

                <button
                  type="button"
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-soft transition hover:border-white/20 hover:text-white"
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFlip();
                  }}
                >
                  Назад
                </button>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Год</p>
                  <p className="mt-2 text-lg font-semibold text-white">
                    {movie.release_year || "—"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Страна</p>
                  <p className="mt-2 text-lg font-semibold text-white">
                    {movie.country || "Не указана"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Рейтинг КП</p>
                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatRating(movie.kp_rating)}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Рейтинг IMDb</p>
                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatRating(movie.imdb_rating)}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Режиссер</p>
                  <p className="mt-2 text-base font-semibold text-white">
                    {movie.director || "Не указано"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-soft">Главный актер</p>
                  <p className="mt-2 text-base font-semibold text-white">
                    {movie.main_actor || "Не указано"}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex min-h-0 flex-1 flex-col rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
                <p className="shrink-0 text-xs uppercase tracking-[0.2em] text-soft">Полное описание</p>

                <div className="scrollbar-subtle mt-3 min-h-0 max-h-[220px] overflow-y-auto pr-2">
                  <p className="text-sm leading-7 text-white/80">
                    {movie.overview || movie.description || "Описание пока отсутствует."}
                  </p>
                </div>
              </div>

              <div className="mt-auto flex flex-wrap gap-3 pt-6">
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white">
                  18+: {movie.adult ? "Да" : "Нет"}
                </span>

                {genres.map((genre) => (
                  <span
                    key={`full-${genre}`}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}