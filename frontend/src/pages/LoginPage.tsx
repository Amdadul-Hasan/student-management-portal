import React, { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_state:
    "Your sign-in session expired or was invalid. Please try again.",
  google_denied: "Google sign-in was cancelled.",
  google_failed: "Google sign-in failed. Please try again.",
  email_not_verified: "Your Google account email is not verified.",
};

function getOAuthErrorMessage(code: string | null): string {
  if (!code) return "";

  return OAUTH_ERROR_MESSAGES[code] ?? "Sign-in failed. Please try again.";
}

export default function LoginPage({
  onLogin,
}: {
  onLogin: () => Promise<void>;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const displayedError =
    formError !== null
      ? formError
      : getOAuthErrorMessage(searchParams.get("error"));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    try {
      await api.login(username, password);
      await onLogin();
      navigate("/dashboard");
    } catch (err) {
      setFormError((err as Error).message);
    }
  }

  return (
    <div className="centered-card">
      <h1>CSE 3100 — Instructor Login</h1>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit">Log in</button>
      </form>
      <a className="btn-ghost oauth-link" href="/api/auth/google">
        Sign in with Google
      </a>
      {displayedError && (
        <p className="error" role="alert">
          {displayedError}
        </p>
      )}
    </div>
  );
}
