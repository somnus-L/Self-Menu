import type { ScaledIngredient } from "../core/scaling";
import { mergeShoppingList } from "../core/scaling";

type ShoppingListProps = {
  ingredients: ScaledIngredient[];
};

export function ShoppingList({ ingredients }: ShoppingListProps) {
  const items = mergeShoppingList(ingredients);

  return (
    <section className="shopping-list">
      <h2>合并采购清单</h2>
      <ul>
        {items.map((item) => (
          <li key={`${item.name}-${item.unit ?? "none"}`}>
            <span>{item.name}</span>
            <strong>{item.displayAmount}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
