import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import AuthShell from "../components/AuthShell";
import { useAuth } from "../context/AuthContext";
import { authAPI } from "../services/api";

const inputClassName =
  "mt-2 w-full rounded-[20px] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm outline-none transition placeholder:text-soft focus:border-white/20";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

    try {
      await authAPI.login(formData.username, formData.password);
      await login();
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.response?.data?.detail || requestError.message || "Не удалось войти.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Sign in"
      title="Вход в FILMDER"
      description="Откройте свою персональную ленту и создавайте live-комнаты для совместного свайпа фильмов."
      alternateLabel="Еще нет аккаунта?"
      alternateHref="/register"
      alternateAction="Создать"
    >
      {error ? (
        <div className="mb-5 rounded-[20px] border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      ) : null}

      <form className="space-y-5" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium">
          Имя пользователя или email
          <input
            className={inputClassName}
            type="text"
            name="username"
            value={formData.username}
            onChange={handleChange}
            disabled={loading}
            required
          />
        </label>

        <label className="block text-sm font-medium">
          Пароль
          <input
            className={inputClassName}
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            disabled={loading}
            required
          />
        </label>

        <div className="flex items-center justify-between gap-3 text-sm">
          <Link className="text-soft transition hover:text-white" to="/forgot-password">
            Забыли пароль?
          </Link>
        </div>

        <button
          type="submit"
          className="w-full rounded-[22px] bg-[color:var(--accent)] px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
          disabled={loading}
        >
          {loading ? "Входим…" : "Войти"}
        </button>
        <span className="text-soft text-sm">Куки используются только для защищенной сессии.</span>
      </form>
    </AuthShell>
  );
}
