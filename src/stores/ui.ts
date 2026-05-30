import { create } from "zustand";

interface UiState {
  selectedPick: string | null;
  setSelectedPick: (p: string | null) => void;
}
export const useUi = create<UiState>((set) => ({
  selectedPick: null,
  setSelectedPick: (p) => set({ selectedPick: p }),
}));
