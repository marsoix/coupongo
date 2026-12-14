import type { FilterOption } from '../../lib/filter-offers';
import { ChevronDownIcon } from './icons';

interface Props {
  label: string;
  value: string;
  allLabel: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  formatOption?: (option: FilterOption) => string;
}

export default function FilterSelect({
  label,
  value,
  allLabel,
  options,
  onChange,
  formatOption,
}: Props) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        className="filter-pill"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {formatOption ? formatOption(option) : `${option.value} (${option.count})`}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted" />
    </label>
  );
}
