type FilterChipsProps = {
  chips: string[];
  label?: string;
};

export function FilterChips({ chips, label = "筛选条件" }: FilterChipsProps) {
  if (chips.length === 0) {
    return null;
  }

  return (
    <ul className="filter-chips" aria-label={label}>
      {chips.map((chip) => (
        <li className="filter-chip" key={chip}>
          {chip}
        </li>
      ))}
    </ul>
  );
}
