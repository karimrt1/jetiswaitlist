"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="admin-form">
      {state.error && (
        <p className="admin-alert" role="alert">
          {state.error}
        </p>
      )}
      <label className="admin-field">
        <span>E-mail</span>
        <input className="input" type="email" name="email" autoComplete="username" required />
      </label>
      <label className="admin-field">
        <span>Пароль</span>
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      <button className="btn btn--primary btn--block" type="submit" disabled={pending}>
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
