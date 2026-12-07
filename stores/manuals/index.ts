import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { ManualInfo, SchoolLevel } from "@/constants/manuals";

import { createMMKVStorage } from "../global";

/** What the student wrote for one exercise. */
export interface ManualAnswer {
  id: string;
  page: number;
  exercise?: string;
  text: string;
  updatedAt: string;
}

interface ManualsState {
  level?: SchoolLevel;
  manuals: ManualInfo[];
  /** manual id → answers */
  answers: Record<string, ManualAnswer[]>;
  setLevel: (level: SchoolLevel) => void;
  addManual: (manual: ManualInfo) => void;
  removeManual: (id: string) => void;
  saveAnswer: (manualId: string, answer: Omit<ManualAnswer, "id" | "updatedAt"> & { id?: string }) => void;
  removeAnswer: (manualId: string, answerId: string) => void;
}

export const useManualsStore = create<ManualsState>()(
  persist(
    (set, get) => ({
      level: undefined,
      manuals: [],
      answers: {},
      setLevel: level => set({ level }),
      addManual: manual => {
        if (get().manuals.some(m => m.id === manual.id)) { return; }
        set({ manuals: [...get().manuals, manual] });
      },
      removeManual: id => {
        const answers = { ...get().answers };
        delete answers[id];
        set({ manuals: get().manuals.filter(m => m.id !== id), answers });
      },
      saveAnswer: (manualId, answer) => {
        const list = get().answers[manualId] ?? [];
        const id = answer.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const next: ManualAnswer = { ...answer, id, updatedAt: new Date().toISOString() };
        const updated = list.some(a => a.id === id) ? list.map(a => (a.id === id ? next : a)) : [...list, next];
        updated.sort((a, b) => a.page - b.page || (a.exercise ?? "").localeCompare(b.exercise ?? "", undefined, { numeric: true }));
        set({ answers: { ...get().answers, [manualId]: updated } });
      },
      removeAnswer: (manualId, answerId) =>
        set({ answers: { ...get().answers, [manualId]: (get().answers[manualId] ?? []).filter(a => a.id !== answerId) } }),
    }),
    {
      name: "manuals-storage",
      storage: createMMKVStorage("manuals"),
      version: 1,
      partialize: state => ({ level: state.level, manuals: state.manuals, answers: state.answers }) as ManualsState,
    }
  )
);
