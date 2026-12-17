import { daysBetween, todayISO } from "./dates";

export const STATUS = { AVAILABLE: "Available", BORROWED: "Borrowed", OVERDUE: "Overdue", RETURNED: "Returned" };

// Overdue is derived from the due date, never stored
export function displayStatus(item, today = todayISO()) {
  if (item.status === "BORROWED") {
    return item.current_due_date && item.current_due_date < today ? STATUS.OVERDUE : STATUS.BORROWED;
  }
  return STATUS.AVAILABLE;
}

export function daysOverdue(item, today = todayISO()) {
  if (!item.current_due_date) return 0;
  return Math.max(0, daysBetween(item.current_due_date, today));
}

const ORDER = { Overdue: 0, Borrowed: 1, Available: 2 };
export function sortByStatus(items, today = todayISO()) {
  return [...items].sort((a, b) => {
    const s = ORDER[displayStatus(a, today)] - ORDER[displayStatus(b, today)];
    if (s) return s;
    if (a.current_due_date && b.current_due_date && a.current_due_date !== b.current_due_date)
      return a.current_due_date < b.current_due_date ? -1 : 1;
    return a.name.localeCompare(b.name) || a.item_code.localeCompare(b.item_code);
  });
}
