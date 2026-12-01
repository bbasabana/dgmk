import { create } from "zustand";

type Status = "idle" | "submitting" | "error" | "success";

type LoginStore = {
  status: Status;
  showPassword: boolean;
  shakeKey: number; // bump to replay the error shake
  setStatus: (s: Status) => void;
  toggleShowPassword: () => void;
  fail: () => void;
  reset: () => void;
};

export const useLoginStore = create<LoginStore>((set) => ({
  status: "idle",
  showPassword: false,
  shakeKey: 0,
  setStatus: (status) => set({ status }),
  toggleShowPassword: () => set((s) => ({ showPassword: !s.showPassword })),
  fail: () => set((s) => ({ status: "error", shakeKey: s.shakeKey + 1 })),
  reset: () => set({ status: "idle" }),
}));
