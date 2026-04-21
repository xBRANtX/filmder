import { Link } from "react-router-dom";

export default function AuthShell({
  eyebrow,
  title,
  description,
  alternateLabel,
  alternateHref,
  alternateAction,
  children,
}) {
  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-6 sm:px-6 lg:px-8">
      <div className="absolute inset-0 soft-grid opacity-30" />
      <div className="absolute left-[-10rem] top-[-6rem] h-72 w-72 rounded-full bg-[color:var(--accent-soft)] blur-3xl" />
      <div className="absolute bottom-[-8rem] right-[-6rem] h-80 w-80 rounded-full bg-[color:color-mix(in_srgb,var(--secondary)_20%,transparent)] blur-3xl" />

      <div className="page-shell relative flex min-h-[calc(100vh-3rem)] items-center justify-center">
        <div className="grid w-full max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="panel-strong hero-glow hidden min-h-[640px] overflow-hidden px-8 py-10 lg:flex lg:flex-col lg:justify-between">
            <div>
              <p className="mt-6 max-w-xl text-sm uppercase tracking-[0.32em] text-soft">
                {eyebrow}
              </p>
              <h1 className="display-title mt-4 max-w-2xl text-5xl font-semibold leading-[0.92] xl:text-7xl">
                Подбирайте кино по вкусу и находите совпадения вместе.
              </h1>
            </div>

            <div className="grid mt-6 gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Swipe mode</p>
                <p className="mt-3 text-sm leading-6 text-white/90">
                  Живой выбор фильмов с клавишами, жестами и общими матчами.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Room mode</p>
                <p className="mt-3 text-sm leading-6 text-white/90">
                  Делитесь кодом комнаты и лайкате фильмы вместе с друзьями.
                </p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.24em] text-soft">Taste graph</p>
                <p className="mt-3 text-sm leading-6 text-white/90">
                  Лайки и дизлайки продолжают обучать персональные рекомендации.
                </p>
              </div>
            </div>
          </section>

          <section className="panel mx-auto w-full max-w-xl px-6 py-7 sm:px-8 sm:py-8">
            <Link
              to="/"
              className="display-title text-xl font-semibold tracking-[-0.04em]"
            >
              FILMDER
            </Link>
            <div className="mt-8">
              <p className="text-xs uppercase tracking-[0.24em] text-soft">{eyebrow}</p>
              <h2 className="display-title mt-3 text-3xl font-semibold sm:text-4xl">
                {title}
              </h2>
            </div>

            <div className="mt-8">{children}</div>

            <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-soft">
              <span>{alternateLabel} </span>
              <Link className="font-semibold text-[color:var(--accent)]" to={alternateHref}>
                {alternateAction}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
