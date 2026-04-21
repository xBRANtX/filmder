import { startTransition, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { moviesAPI } from "../services/api";

const placeholders = [
  { id: "p1", title: "Shared Room", release_year: "Live", poster_url: "" },
  { id: "p2", title: "Taste Sync", release_year: "Swipe", poster_url: "" },
  { id: "p3", title: "Invite Code", release_year: "Pair", poster_url: "" },
];

export default function MainPage() {
  const [heroMovies, setHeroMovies] = useState(placeholders);

  useEffect(() => {
    let active = true;

    const loadPosters = async () => {
      try {
        const movies = await moviesAPI.getAllMovies();
        const selected = movies.filter((movie) => movie.poster_url).slice(0, 3);
        if (active && selected.length > 0) {
          startTransition(() => {
            setHeroMovies(selected);
          });
        }
      } catch (error) {
        console.error(error);
      }
    };

    loadPosters();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 soft-grid opacity-30" />
      <div className="absolute left-[-8rem] top-[-4rem] h-72 w-72 rounded-full bg-[color:var(--accent-soft)] blur-3xl" />
      <div className="absolute bottom-[-10rem] right-[-5rem] h-80 w-80 rounded-full bg-[color:color-mix(in_srgb,var(--secondary)_18%,transparent)] blur-3xl" />

      <div className="page-shell relative flex min-h-screen flex-col">
        <header className="flex items-center justify-between py-4">
          <div>
            <p className="display-title text-2xl font-semibold">FILMDER</p>
            <p className="text-sm text-soft">Фильмы по вкусу и мэтчи вдвоем</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              className="rounded-full border border-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/[0.05]"
              to="/register"
            >
              Регистрация
            </Link>
            <Link
              className="rounded-full bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105"
              to="/login"
            >
              Войти
            </Link>
          </div>
        </header>

        <main className="grid flex-1 gap-10 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <section>
            <p className="text-xs uppercase tracking-[0.32em] text-soft">New collaborative mode</p>
            <h1 className="display-title mt-5 max-w-4xl text-5xl font-semibold leading-[0.9] sm:text-6xl lg:text-8xl">
              Свайпайте фильмы соло или вместе с друзьями.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-soft sm:text-lg">
              FILMDER собирает персональную ленту из ваших предпочтений, а новый room mode добавляет возможность синхронного свайпа с другом в одной ленте и мгновенного мэтча при совпадении лайков. Идеально для совместного выбора фильма на вечер или знакомства со вкусами друг друга.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105"
                to="/register"
              >
                Создать аккаунт
              </Link>
              <Link
                className="rounded-full border border-white/10 px-6 py-3 text-sm font-semibold transition hover:bg-white/[0.05]"
                to="/login"
              >
                Открыть web-приложение
              </Link>
            </div>

            {/* <div className="mt-10 grid gap-4 sm:grid-cols-3">
              <div className="panel px-5 py-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Персональная лента</p>
                <p className="mt-3 text-sm leading-6 text-white/85">
                  Персональные рекомендации остаются основой ленты и продолжают обучаться от лайков и дизлайков.
                </p>
              </div>
              <div className="panel px-5 py-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Invite code</p>
                <p className="mt-3 text-sm leading-6 text-white/85">
                  Создайте комнату за один клик, отправьте код другу и собирайте общий кинопул в реальном времени.
                </p>
              </div>
              <div className="panel px-5 py-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Общий мэтч</p>
                <p className="mt-3 text-sm leading-6 text-white/85">
                  Если оба участника ставят лайк одному фильму, он сразу фиксируется в списке совместных мэтчей.
                </p>
              </div>
            </div> */}
          </section>

          <section className="hero-glow relative flex min-h-[560px] items-center justify-center">
            <div className="panel-strong absolute inset-8 hidden lg:block" />
            <div className="relative flex w-full max-w-[580px] items-center justify-center">
              {heroMovies.map((movie, index) => {
                const rotation = [-12, 0, 10][index] ?? 0;
                const offsetX = [-90, 0, 100][index] ?? 0;
                const offsetY = [50, -10, 55][index] ?? 0;
                const backgroundImage = movie.poster_url
                  ? `linear-gradient(180deg, rgba(7,17,31,0.1), rgba(7,17,31,0.7)), url(${movie.poster_url})`
                  : "linear-gradient(160deg, rgba(246,181,68,0.4), rgba(7,17,31,0.86) 55%, rgba(37,121,124,0.55))";

                return (
                  <article
                    key={movie.id}
                    className="absolute h-[430px] w-[250px] rounded-[32px] border border-white/10 shadow-[0_32px_80px_rgba(2,8,20,0.5)]"
                    style={{
                      transform: `translate(${offsetX}px, ${offsetY}px) rotate(${rotation}deg)`,
                      backgroundImage,
                      backgroundPosition: "center",
                      backgroundSize: "cover",
                    }}
                  >
                    <div className="flex h-full flex-col justify-end rounded-[32px] bg-gradient-to-t from-black/85 via-black/20 to-transparent p-5">
                      <p className="text-xs uppercase tracking-[0.24em] text-white/65">
                        {movie.release_year || "FILMDER"}
                      </p>
                      <h2 className="display-title mt-3 text-3xl font-semibold text-white">
                        {movie.title}
                      </h2>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
