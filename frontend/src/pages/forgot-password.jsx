import { useState } from "react";
import { Link } from "react-router-dom";

import AuthShell from "../components/AuthShell";
import { authAPI } from "../services/api";

const inputClassName =
  "mt-2 w-full rounded-[20px] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm outline-none transition placeholder:text-soft focus:border-white/20";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await authAPI.forgotPassword(email);
      setMessage(response?.message || "Если такой email существует, инструкция уже отправлена.");
      setEmail("");
    } catch (requestError) {
      console.error(requestError);
      setError(requestError.response?.data?.detail || requestError.message || "Не удалось отправить запрос.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Recovery"
      title="Восстановление пароля"
      description="Отправим ссылку на почту, чтобы вы могли снова открыть профиль и вернуться к своей киноленте."
      alternateLabel="Вспомнили пароль?"
      alternateHref="/login"
      alternateAction="Вернуться ко входу"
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

      <form className="space-y-5" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium">
          Email
          <input
            className={inputClassName}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={loading}
            required
          />
        </label>

        <button
          type="submit"
          className="w-full rounded-[22px] bg-[color:var(--accent)] px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
          disabled={loading}
        >
          {loading ? "Отправляем…" : "Отправить ссылку"}
        </button>

        <p className="text-sm text-soft">
          После восстановления вы сможете снова зайти в аккаунт и продолжить свайпить фильмы.
          {" "}
          <Link className="text-[color:var(--accent)]" to="/login">
            Назад
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
