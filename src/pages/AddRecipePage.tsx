import { useState, type FormEvent } from "react";
import { FileJson, WandSparkles } from "lucide-react";
import { buildManualDish, exportDishJson, type ManualDishInput } from "../core/manualRecipe";
import type { DishCategory, IngredientUnit } from "../core/types";

const CATEGORY_OPTIONS: Array<{ value: DishCategory; label: string }> = [
  { value: "vegetable", label: "素菜" },
  { value: "meat", label: "肉菜" },
  { value: "aquatic", label: "水产" },
  { value: "soup", label: "汤羹" },
  { value: "breakfast", label: "早餐" },
  { value: "staple", label: "主食" },
  { value: "dessert", label: "甜点" },
  { value: "drink", label: "饮品" },
];

const UNIT_OPTIONS: IngredientUnit[] = ["g", "ml", "个", "只", "颗", "勺", "适量"];
const DECIMAL_NUMBER_PATTERN = /^\d+(?:\.\d+)?$/;
const ERROR_SUMMARY_ID = "manual-recipe-errors";

function splitTags(value: string): string[] {
  return value
    .split(/[,，、\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitSteps(value: string): string[] {
  return value
    .split(/\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseDecimalNumber(value: string): number {
  const trimmed = value.trim();
  return DECIMAL_NUMBER_PATTERN.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function optionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : parseDecimalNumber(trimmed);
}

function validationMessages(error: unknown): string[] {
  if (!(error instanceof Error)) {
    return ["生成失败，请检查输入后重试"];
  }

  return error.message
    .replace(/^Invalid manual dish input:\s*/, "")
    .split(";")
    .map((message) => message.trim())
    .filter(Boolean);
}

export function AddRecipePage() {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<DishCategory>("vegetable");
  const [cuisine, setCuisine] = useState("湘菜");
  const [province, setProvince] = useState("湖南");
  const [tastes, setTastes] = useState("家常");
  const [basePeople, setBasePeople] = useState("2.5");
  const [ingredientName, setIngredientName] = useState("土豆");
  const [ingredientAmount, setIngredientAmount] = useState("300");
  const [ingredientUnit, setIngredientUnit] = useState<IngredientUnit>("g");
  const [minutes, setMinutes] = useState("12");
  const [totalKcal, setTotalKcal] = useState("220");
  const [steps, setSteps] = useState("食材洗净改刀。\n热锅下油，炒至熟透并调味。");
  const [errors, setErrors] = useState<string[]>([]);
  const [exportedJson, setExportedJson] = useState("");
  const errorSummaryId = errors.length > 0 ? ERROR_SUMMARY_ID : undefined;
  const nameHasError = errors.some((error) => error === "name is required" || error === "name must be a string");
  const basePeopleHasError = errors.some((error) => error.includes("basePeople"));
  const ingredientHasError = errors.some((error) => error.includes("ingredients[0].name"));
  const ingredientAmountHasError = errors.some((error) => error.includes("ingredients[0].amount"));
  const minutesHasError = errors.some((error) => error.includes("minutes"));
  const totalKcalHasError = errors.some((error) => error.includes("totalKcal"));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: ManualDishInput = {
      name,
      category,
      cuisines: splitTags(cuisine),
      provinces: splitTags(province),
      tastes: splitTags(tastes),
      seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      basePeople: parseDecimalNumber(basePeople),
      ingredients: [
        {
          name: ingredientName,
          amount: optionalNumber(ingredientAmount),
          unit: ingredientUnit,
          role: "main",
          scalable: true,
        },
      ],
      totalKcal: optionalNumber(totalKcal),
      minutes: optionalNumber(minutes),
      steps: splitSteps(steps),
      mealTypes: ["lunch", "dinner"],
      digestionBurden: "medium",
      oilLevel: "medium",
      spiceLevel: "mild",
    };

    try {
      const dish = buildManualDish(input);
      setExportedJson(exportDishJson(dish));
      setErrors([]);
    } catch (error) {
      setExportedJson("");
      setErrors(validationMessages(error));
    }
  }

  return (
    <section className="page add-recipe-page" aria-labelledby="add-recipe-heading">
      <div className="page-heading">
        <p className="section-kicker">文件导出</p>
        <h1 id="add-recipe-heading">新增菜品</h1>
        <p>
          填写手工菜品后生成本地 JSON。此页面不会保存数据库或写入项目文件，请将导出的 JSON
          追加到 <code>src/data/custom-dishes.json</code>，或合并进 curated 数据。
        </p>
      </div>

      <form className="manual-recipe-panel" onSubmit={handleSubmit}>
        <div className="manual-recipe-grid">
          <label className="form-field" htmlFor="manual-recipe-name">
            菜名
            <input
              aria-describedby={nameHasError ? errorSummaryId : undefined}
              aria-invalid={nameHasError || undefined}
              id="manual-recipe-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="酸辣土豆丝"
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-category">
            食材类型
            <select
              id="manual-recipe-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as DishCategory)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="manual-recipe-cuisine">
            菜系
            <input id="manual-recipe-cuisine" value={cuisine} onChange={(event) => setCuisine(event.target.value)} />
          </label>

          <label className="form-field" htmlFor="manual-recipe-province">
            省份
            <input id="manual-recipe-province" value={province} onChange={(event) => setProvince(event.target.value)} />
          </label>

          <label className="form-field" htmlFor="manual-recipe-tastes">
            口味
            <input
              id="manual-recipe-tastes"
              value={tastes}
              onChange={(event) => setTastes(event.target.value)}
              placeholder="家常、酸辣"
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-people">
            基础人数
            <input
              aria-describedby={basePeopleHasError ? errorSummaryId : undefined}
              aria-invalid={basePeopleHasError || undefined}
              id="manual-recipe-people"
              inputMode="decimal"
              value={basePeople}
              onChange={(event) => setBasePeople(event.target.value)}
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-ingredient">
            主料
            <input
              aria-describedby={ingredientHasError ? errorSummaryId : undefined}
              aria-invalid={ingredientHasError || undefined}
              id="manual-recipe-ingredient"
              value={ingredientName}
              onChange={(event) => setIngredientName(event.target.value)}
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-amount">
            主料用量
            <input
              aria-describedby={ingredientAmountHasError ? errorSummaryId : undefined}
              aria-invalid={ingredientAmountHasError || undefined}
              id="manual-recipe-amount"
              inputMode="decimal"
              value={ingredientAmount}
              onChange={(event) => setIngredientAmount(event.target.value)}
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-unit">
            单位
            <select
              id="manual-recipe-unit"
              value={ingredientUnit}
              onChange={(event) => setIngredientUnit(event.target.value as IngredientUnit)}
            >
              {UNIT_OPTIONS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="manual-recipe-minutes">
            烹饪分钟
            <input
              aria-describedby={minutesHasError ? errorSummaryId : undefined}
              aria-invalid={minutesHasError || undefined}
              id="manual-recipe-minutes"
              inputMode="numeric"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>

          <label className="form-field" htmlFor="manual-recipe-kcal">
            热量 kcal
            <input
              aria-describedby={totalKcalHasError ? errorSummaryId : undefined}
              aria-invalid={totalKcalHasError || undefined}
              id="manual-recipe-kcal"
              inputMode="decimal"
              value={totalKcal}
              onChange={(event) => setTotalKcal(event.target.value)}
            />
          </label>
        </div>

        <label className="form-field manual-recipe-steps" htmlFor="manual-recipe-steps">
          做法
          <textarea id="manual-recipe-steps" value={steps} onChange={(event) => setSteps(event.target.value)} rows={4} />
        </label>

        {errors.length > 0 ? (
          <div className="manual-recipe-error" id={ERROR_SUMMARY_ID} role="alert">
            <strong>无法生成 JSON</strong>
            <ul>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="manual-recipe-actions">
          <button className="primary-action" type="submit">
            <WandSparkles size={18} aria-hidden="true" />
            生成 JSON
          </button>
          <span>
            默认按 <strong>2-3人份</strong>、午餐/晚餐、全年可用生成。
          </span>
        </div>
      </form>

      <label className="json-output" htmlFor="manual-recipe-json">
        <span>
          <FileJson size={18} aria-hidden="true" />
          导出 JSON
        </span>
        <textarea
          id="manual-recipe-json"
          value={exportedJson}
          readOnly
          rows={18}
          placeholder="点击生成 JSON 后会显示可复制的菜品对象。"
        />
      </label>
    </section>
  );
}
