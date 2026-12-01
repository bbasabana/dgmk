import { create } from "zustand";

export type ToastIcon = "sad" | "key" | "phone" | "badge" | "lock" | "happy" | "alert" | "file";
export type Toast = { id: number; icon: ToastIcon; title: string; message: string };

type ToastStore = {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
};

let seq = 0;
export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  // un seul toast à la fois : le nouveau remplace l'ancien
  push: (t) => set({ toasts: [{ ...t, id: ++seq }] }),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  error: (icon: Exclude<ToastIcon, "happy">, title: string, message: string) => useToastStore.getState().push({ icon, title, message }),
  success: (title: string, message: string) => useToastStore.getState().push({ icon: "happy", title, message }),
};
