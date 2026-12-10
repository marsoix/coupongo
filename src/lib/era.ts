/** Chronological sort for the expiry buckets used by filters and collections. */
const ERA_ORDER = ['Expiring soon', 'This month', 'Later', 'No expiry', 'Undated'];

export function eraSortValue(era: string): number {
  const index = ERA_ORDER.indexOf(era);
  if (index !== -1) return index;
  const year = era.match(/^(\d{4})$/);
  if (year) return 1000 + Number(year[1]);
  return 5000;
}
