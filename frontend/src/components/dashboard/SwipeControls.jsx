const controls = [
  {
    id: "rewind",
    label: "Назад",
    description: "Вернуться к предыдущей карточке",
    className: "border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]",
  },
  {
    id: "dislike",
    label: "Нет",
    description: "Убрать фильм из ленты",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-100 hover:bg-rose-500/15",
  },
  {
    id: "flip",
    label: "Инфо",
    description: "Перевернуть карточку",
    className: "border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]",
  },
  {
    id: "skip",
    label: "Дальше",
    description: "Пропустить без оценки",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-100 hover:bg-sky-500/15",
  },
  {
    id: "like",
    label: "Да",
    description: "Сохранить в лайки",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15",
  },
];

export default function SwipeControls({ onAction, disabled }) {
  return (
    <div className="grid gap-3 sm:grid-cols-5">
      {controls.map((control) => {
        const isDisabled = disabled && control.id !== "flip" && control.id !== "rewind";

        return (
          <button
            key={control.id}
            type="button"
            className={`group rounded-[24px] border px-4 py-4 text-left transition ${control.className} ${
              isDisabled ? "cursor-not-allowed opacity-45" : ""
            }`}
            disabled={isDisabled}
            onClick={() => onAction(control.id)}
          >
            <p className="display-title text-lg font-semibold">{control.label}</p>
            <p className="mt-1 text-xs leading-5 text-white/60 group-hover:text-white/75">
              {control.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}
