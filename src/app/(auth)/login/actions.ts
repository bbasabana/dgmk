"use server";
import { authenticate } from "@/server/auth/login";
import { parseIdentifier, type IdKind } from "@/lib/identifier";

export type LoginState = {
  error?: "identifier" | "password" | "invalid" | "locked" | "inactive";
  idKind?: IdKind;
  retryInMin?: number;
  login?: string;
  redirectTo?: string;
};

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const login = String(form.get("login") ?? "");
  const password = String(form.get("password") ?? "");
  const id = parseIdentifier(login);
  if (!id.ok) return { error: "identifier", idKind: id.kind, login };
  if (password.length < 8 || password.length > 128) return { error: "password", login };

  const r = await authenticate(login, password);
  return r.ok ? { redirectTo: r.redirectTo } : { error: r.error, retryInMin: r.retryInMin, login };
}
