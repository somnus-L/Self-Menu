import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAppData } from "../../src/core/data";
import { useAppData } from "../../src/hooks/useAppData";
import { useRecommendation } from "../../src/hooks/useRecommendation";

afterEach(() => {
  vi.useRealTimers();
});

describe("useAppData", () => {
  it("loads local dictionaries and keeps the data reference stable during a hook lifecycle", () => {
    const { result, rerender } = renderHook(() => useAppData());
    const firstData = result.current;

    expect(firstData.dishes.length).toBeGreaterThanOrEqual(5);
    expect(firstData.rules.defaultCuisine).toBe("湘菜");

    rerender();

    expect(result.current).toBe(firstData);
  });
});

describe("useRecommendation", () => {
  it("initializes input defaults from the current date and app rules", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();

    const { result } = renderHook(() => useRecommendation(data));

    expect(result.current.defaults).toMatchObject({
      mealType: "lunch",
      peopleCount: data.rules.defaultPeopleCount,
      cuisine: "湘菜",
      province: "湖南",
      maxMinutes: data.rules.timeDefaults.lunch.max,
      month: 6,
    });
    expect(result.current.input).toEqual(result.current.defaults);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("generates recommendations and updates the seed for rerolls", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const { result } = renderHook(() => useRecommendation(data));

    act(() => {
      result.current.generate({ seed: 1 });
    });

    expect(result.current.input.seed).toBe(1);
    expect(result.current.recommendation?.dishes.length).toBeGreaterThan(0);

    act(() => {
      result.current.generate({ seed: 2 });
    });

    expect(result.current.input.seed).toBe(2);
    expect(result.current.recommendation?.dishes.length).toBeGreaterThan(0);
  });

  it("generates from the latest queued input state", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const { result } = renderHook(() => useRecommendation(data));

    act(() => {
      result.current.updateInput({ peopleCount: 4 });
      result.current.generate({ seed: 3 });
    });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(3);
    expect(result.current.recommendation?.totalKcal).toBeGreaterThan(0);
    expect(result.current.recommendation?.kcalPerPerson).toBe(
      Math.round(result.current.recommendation!.totalKcal! / 4),
    );
  });

  it("clears an existing recommendation when input is updated", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const { result } = renderHook(() => useRecommendation(data));

    act(() => {
      result.current.generate({ seed: 4 });
    });

    expect(result.current.input.peopleCount).toBe(2);
    expect(result.current.recommendation).toBeDefined();

    act(() => {
      result.current.updateInput({ peopleCount: 4 });
    });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("resets input and clears recommendation when time-derived defaults change", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const { result, rerender } = renderHook(() => useRecommendation(data));

    act(() => {
      result.current.generate({ seed: 5 });
    });

    expect(result.current.defaults.mealType).toBe("lunch");
    expect(result.current.recommendation).toBeDefined();

    vi.setSystemTime(new Date(2026, 5, 8, 19, 0));
    rerender();

    expect(result.current.defaults).toMatchObject({
      mealType: "dinner",
      peopleCount: data.rules.defaultPeopleCount,
      cuisine: "湘菜",
      province: "湖南",
      maxMinutes: data.rules.timeDefaults.dinner.max,
      month: 6,
    });
    expect(result.current.input).toEqual(result.current.defaults);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("resets input and clears recommendation when rule-derived defaults change", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const changedData = {
      ...data,
      rules: {
        ...data.rules,
        defaultPeopleCount: 3,
        defaultCuisine: "粤菜",
        defaultProvince: "广东",
        timeDefaults: {
          ...data.rules.timeDefaults,
          lunch: {
            ...data.rules.timeDefaults.lunch,
            max: 60,
          },
        },
      },
    };
    const { result, rerender } = renderHook(({ appData }) => useRecommendation(appData), {
      initialProps: { appData: data },
    });

    act(() => {
      result.current.generate({ seed: 6 });
    });

    expect(result.current.recommendation).toBeDefined();

    rerender({ appData: changedData });

    expect(result.current.defaults).toMatchObject({
      mealType: "lunch",
      peopleCount: 3,
      cuisine: "粤菜",
      province: "广东",
      maxMinutes: 60,
      month: 6,
    });
    expect(result.current.input).toEqual(result.current.defaults);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("keeps input and clears recommendation when dishes change without changing defaults", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const changedData = {
      ...data,
      dishes: data.dishes.slice(1),
    };
    const { result, rerender } = renderHook(({ appData }) => useRecommendation(appData), {
      initialProps: { appData: data },
    });

    act(() => {
      result.current.updateInput({ peopleCount: 4 });
      result.current.generate({ seed: 7 });
    });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(7);
    expect(result.current.recommendation).toBeDefined();

    rerender({ appData: changedData });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(7);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("keeps input and clears recommendation when selected dish content changes without changing ids", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const { result, rerender } = renderHook(({ appData }) => useRecommendation(appData), {
      initialProps: { appData: data },
    });

    act(() => {
      result.current.updateInput({ peopleCount: 4 });
      result.current.generate({ seed: 9 });
    });

    const selectedDishId = result.current.recommendation!.dishes[0]!.id;
    const changedData = {
      ...data,
      dishes: data.dishes.map((dish) =>
        dish.id === selectedDishId
          ? {
              ...dish,
              tastes: [...dish.tastes, "测试口味"],
            }
          : dish,
      ),
    };

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(9);
    expect(result.current.recommendation).toBeDefined();

    rerender({ appData: changedData });

    expect(changedData.dishes.map((dish) => dish.id)).toEqual(data.dishes.map((dish) => dish.id));
    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(9);
    expect(result.current.recommendation).toBeUndefined();
  });

  it("keeps input and clears recommendation when recommendation rule weights change without changing defaults", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 8, 12, 30));
    const data = buildAppData();
    const changedData = {
      ...data,
      rules: {
        ...data.rules,
        weights: {
          ...data.rules.weights,
          cuisine: data.rules.weights.cuisine + 1,
        },
      },
    };
    const { result, rerender } = renderHook(({ appData }) => useRecommendation(appData), {
      initialProps: { appData: data },
    });

    act(() => {
      result.current.updateInput({ peopleCount: 4 });
      result.current.generate({ seed: 8 });
    });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(8);
    expect(result.current.recommendation).toBeDefined();

    rerender({ appData: changedData });

    expect(result.current.input.peopleCount).toBe(4);
    expect(result.current.input.seed).toBe(8);
    expect(result.current.recommendation).toBeUndefined();
  });
});
