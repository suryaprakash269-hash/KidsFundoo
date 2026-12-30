"use client";

import { useSyncExternalStore } from "react";
import { DifficultyLevel, difficultyLevels } from "./challenges";

export type DifficultyState = {
  level: DifficultyLevel;
  adaptive: boolean;
};

const STORAGE_KEY = "kidsfundoo:difficulty-state";
let state: DifficultyState = { level: "small", adaptive: true };
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export const difficultyStore = {
  getSnapshot(): DifficultyState {
    return state;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  hydrate(): void {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed: unknown = JSON.parse(stored);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          "level" in parsed &&
          difficultyLevels.includes(parsed.level as DifficultyLevel) &&
          "adaptive" in parsed &&
          typeof parsed.adaptive === "boolean"
        ) {
          state = { level: parsed.level as DifficultyLevel, adaptive: parsed.adaptive };
        }
      } catch (error) {
        console.warn("Saved play settings could not be read.", error);
      }
    }
    emit();
  },

  setLevel(level: DifficultyLevel): void {
    state = { ...state, level };
    this.persist();
  },

  setAdaptive(adaptive: boolean): void {
    state = { ...state, adaptive };
    this.persist();
  },

  persist(): void {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    emit();
  },
};

export function useDifficultyStore(): DifficultyState {
  return useSyncExternalStore(
    difficultyStore.subscribe,
    difficultyStore.getSnapshot,
    difficultyStore.getSnapshot,
  );
}
