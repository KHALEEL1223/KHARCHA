"use client";
import { create } from "zustand";

export type ToastTone = "neutral" | "success" | "error";
export interface Toast {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
  duration: number;
}

let seq = 0;
interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id" | "duration" | "tone"> & { tone?: ToastTone; duration?: number }) => number;
  dismiss: (id: number) => void;
}

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = ++seq;
    const toast: Toast = { tone: "neutral", duration: t.action ? 6000 : 3500, ...t, id };
    set({ toasts: [...get().toasts.slice(-3), toast] });
    setTimeout(() => get().dismiss(id), toast.duration);
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
}));

export const toast = (title: string, opts: Partial<Omit<Toast, "id" | "title">> = {}) => useToasts.getState().push({ title, ...opts });
