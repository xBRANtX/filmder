import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import AuthShell from "../components/AuthShell";
import { authAPI } from "../services/api";

const inputClassName =
  "mt-2 w-full rounded-[20px] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm outline-none transition placeholder:text-soft focus:border-white/20";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ password: "", confirmPassword: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [tokenValid, setTokenValid] = useState(null);

  useEffect(() => {
    let active = true;

    const verifyToken = async () => {
      if (!token) {
        setTokenValid(false);
        return;
      }

      try {
        await authAPI.verifyResetToken(token);
        if (active) setTokenValid(true);
      } catch (requestError) {
        console.error(requestError);
        if (active) {
          setTokenValid(false);
          setError("Ссылка недействительна или срок ее действия уже истек.");
        }
      }
    };

    verifyToken();
    return () => {
      active = false;
    };
  }, [token]);

  const handleChange = (event) => {
    setFormData((currentData) => ({
      ...currentData,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError("Пароли не совпадают.");
      return;
    }
    if (formData.password.length < 6) {
      setError("Пароль должен содержать не менее 6 символов.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await authAPI.resetPassword(token, formData.password);
      setMessage("Пароль обновлен. Сейчас вернем на страницу входа.");
      window.setTimeout(() => navigate("/login"), 1600);
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.response?.data?.detail || requestError.message || "Не удалось сменить пароль.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Reset password"
      title={tokenValid === false ? "Ссылка недействительна" : "Новый пароль"}
      description="Обновите пароль и вернитесь в FILMDER, чтобы снова открыть подборки и совместные комнаты."
      alternateLabel="Нужна новая ссылка?"
      alternateHref="/forgot-password"
      alternateAction="Запросить снова"
    >
      {error ? (
        <div className="mb-5 rounded-[20px] border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="mb-5 rounded-[20px] border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
          {message}
        </div>
      ) : null}

      {tokenValid === false ? (
        <div className="space-y-4">
          <p className="text-sm leading-7 text-soft">
            Похоже, ссылка устарела. Запросите новую и попробуйте еще раз.
          </p>
          <Link className="inline-flex rounded-[22px] bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105" to="/forgot-password">
            Запросить новую ссылку
          </Link>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium">
            Новый пароль
            <input
              className={inputClassName}
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              disabled={loading}
              minLength={6}
              required
            />
          </label>

          <label className="block text-sm font-medium">
            Повтор пароля
            <input
              className={inputClassName}
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              disabled={loading}
              minLength={6}
              required
            />
          </label>

          <button
            type="submit"
            className="w-full rounded-[22px] bg-[color:var(--accent)] px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
            disabled={loading || tokenValid === false}
          >
            {loading ? "Обновляем…" : "Сменить пароль"}
          </button>

          <p className="text-sm text-soft">
            <Link className="text-[color:var(--accent)]" to="/login">
              Вернуться ко входу
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
