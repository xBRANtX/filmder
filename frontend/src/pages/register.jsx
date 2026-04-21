import { useState } from "react";
import { Link } from "react-router-dom";

import AuthShell from "../components/AuthShell";
import { authAPI } from "../services/api";

const inputClassName =
  "mt-2 w-full rounded-[20px] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm outline-none transition placeholder:text-soft focus:border-white/20";

const months = [
  { value: 1, label: "Январь" },
  { value: 2, label: "Февраль" },
  { value: 3, label: "Март" },
  { value: 4, label: "Апрель" },
  { value: 5, label: "Май" },
  { value: 6, label: "Июнь" },
  { value: 7, label: "Июль" },
  { value: 8, label: "Август" },
  { value: 9, label: "Сентябрь" },
  { value: 10, label: "Октябрь" },
  { value: 11, label: "Ноябрь" },
  { value: 12, label: "Декабрь" },
];

export default function Register() {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    password_confirm: "",
    born_day: "",
    born_month: "",
    born_year: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const years = Array.from({ length: 101 }, (_, index) => new Date().getFullYear() - index);
  const days = Array.from({ length: 31 }, (_, index) => index + 1);

  const handleChange = (event) => {
    setFormData((currentData) => ({
      ...currentData,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const { born_day, born_month, born_year, ...rest } = formData;
    if (!born_day || !born_month || !born_year) {
      setError("Выберите полную дату рождения.");
      setLoading(false);
      return;
    }

    if (formData.password !== formData.password_confirm) {
      setError("Пароли не совпадают.");
      setLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError("Пароль должен содержать не менее 6 символов.");
      setLoading(false);
      return;
    }

    try {
      const born_date = `${born_year}-${String(born_month).padStart(2, "0")}-${String(born_day).padStart(2, "0")}`;
      await authAPI.register({ ...rest, born_date });
      setSuccess("Аккаунт создан. Через пару секунд откроем страницу входа.");
      window.setTimeout(() => {
        window.location.href = "/login";
      }, 1600);
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.response?.data?.detail || requestError.message || "Не удалось зарегистрироваться.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Create account"
      title="Регистрация"
      description="Создайте профиль, чтобы собирать рекомендации, следить за лайками друзей и открывать совместные swipe-room."
      alternateLabel="Уже зарегистрированы?"
      alternateHref="/login"
      alternateAction="Войти"
    >
      {error ? (
        <div className="mb-5 rounded-[20px] border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="mb-5 rounded-[20px] border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
          {success}
        </div>
      ) : null}

      <form className="space-y-5" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium">
          Имя пользователя
          <input className={inputClassName} name="username" value={formData.username} onChange={handleChange} disabled={loading} required />
        </label>

        <label className="block text-sm font-medium">
          Email
          <input className={inputClassName} type="email" name="email" value={formData.email} onChange={handleChange} disabled={loading} required />
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Пароль
            <input className={inputClassName} type="password" name="password" value={formData.password} onChange={handleChange} disabled={loading} required />
          </label>
          <label className="block text-sm font-medium">
            Повтор пароля
            <input className={inputClassName} type="password" name="password_confirm" value={formData.password_confirm} onChange={handleChange} disabled={loading} required />
          </label>
        </div>

        <div>
          <p className="text-sm font-medium">Дата рождения</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <select className={inputClassName} name="born_day" value={formData.born_day} onChange={handleChange} disabled={loading} required>
              <option value="">День</option>
              {days.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
            <select className={inputClassName} name="born_month" value={formData.born_month} onChange={handleChange} disabled={loading} required>
              <option value="">Месяц</option>
              {months.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
            <select className={inputClassName} name="born_year" value={formData.born_year} onChange={handleChange} disabled={loading} required>
              <option value="">Год</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-sm leading-7 text-soft">
          Нажимая кнопку регистрации, вы соглашаетесь с нашими{" "}
          <a className="text-[color:var(--accent)]" href="/terms" target="_blank" rel="noopener noreferrer">
            условиями использования
          </a>
          .
          {" "}
          <Link className="text-[color:var(--accent)]" to="/login">
            Уже есть аккаунт?
          </Link>
        </p>

        <button
          type="submit"
          className="w-full rounded-[22px] bg-[color:var(--accent)] px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
          disabled={loading}
        >
          {loading ? "Создаем профиль…" : "Создать аккаунт"}
        </button>
      </form>
    </AuthShell>
  );
}
