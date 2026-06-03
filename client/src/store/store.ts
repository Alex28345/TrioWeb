import { create } from 'zustand';
import type { GameView, RoomInfo } from '@trioweb/shared';

export interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'error' | 'success';
}

interface AppState {
  name: string;
  code: string | null;
  room: RoomInfo | null;
  game: GameView | null;
  toasts: Toast[];
  setName: (name: string) => void;
  setCode: (code: string | null) => void;
  setRoom: (room: RoomInfo | null) => void;
  setGame: (game: GameView | null) => void;
  pushToast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  reset: () => void;
}

let toastId = 0;

export const useStore = create<AppState>((set) => ({
  name: localStorage.getItem('trio-name') ?? '',
  code: null,
  room: null,
  game: null,
  toasts: [],
  setName: (name) => {
    localStorage.setItem('trio-name', name);
    set({ name });
  },
  setCode: (code) => set({ code }),
  setRoom: (room) => set({ room }),
  setGame: (game) => set({ game }),
  pushToast: (message, kind = 'info') => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ code: null, room: null, game: null }),
}));
