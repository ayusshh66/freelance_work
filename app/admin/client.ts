import { createContext, useContext } from "react";
import type { Board } from "@/lib/store";
export async function call(op: string, data: unknown = {}) {
  const response = await fetch("/api/admin?op=" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const value = await response.json();
  if (!response.ok) {
    if ((response.status === 401 || (op === "board" && response.status === 403)) && op !== "login")
      window.location.replace("/admin/login");
    throw Error(value.error);
  }
  return value;
}
export type Run = (op: string, data: unknown, question?: string) => Promise<boolean>;
export const Context = createContext<{
  data: Board;
  run: Run;
  refresh: () => Promise<void>;
  notify: (msg: string) => void;
  go: (page: string) => void;
} | null>(null);
export function useBoard() {
  return useContext(Context)!;
}
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export function localDate(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Please retry.");
