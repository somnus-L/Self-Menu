import { useMemo } from "react";
import { buildAppData, type AppData } from "../core/data";

export function useAppData(): AppData {
  return useMemo(() => buildAppData(), []);
}
