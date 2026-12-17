import { formatShort } from "./dates";

export const STUDENT_NO = /^\d{6}$/; // e.g. 230123
export const STAFF_ID = /^[A-Za-z0-9-]{3,15}$/; // e.g. EMP-0042
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns { field: message }; an empty object means valid
export function validateBorrow(f) {
  const e = {};
  if (!f.item_id) e.item_id = "Choose an item";
  if (!f.student_no.trim()) e.student_no = "Student number is required";
  else if (!STUDENT_NO.test(f.student_no.trim())) e.student_no = "Use 6 digits, e.g. 230123";
  if (!f.full_name.trim()) e.full_name = "Borrower name is required";
  if (!f.borrow_date) e.borrow_date = "Borrow date is required";
  if (!f.due_date) e.due_date = "Due date is required";
  else if (f.borrow_date && f.due_date <= f.borrow_date) e.due_date = `Must be after ${formatShort(f.borrow_date)}`;
  return e;
}

export function validateReturn(f, borrowDate) {
  const e = {};
  if (!f.item_id) e.item_id = "Choose an item";
  if (!f.return_date) e.return_date = "Return date is required";
  else if (borrowDate && f.return_date < borrowDate) e.return_date = `Can't be before ${formatShort(borrowDate)}`;
  return e;
}

export function validateSignUp(f) {
  const e = {};
  if (!f.full_name.trim()) e.full_name = "Full name is required";
  const staff = f.account_type === "staff";
  if (!f.student_no.trim()) e.student_no = staff ? "Employee ID is required" : "Student number is required";
  else if (staff && !STAFF_ID.test(f.student_no.trim())) e.student_no = "Use letters, numbers or dashes (3–15 characters)";
  else if (!staff && !STUDENT_NO.test(f.student_no.trim())) e.student_no = "Use 6 digits, e.g. 230123";
  if (!EMAIL.test(f.email.trim())) e.email = "Enter a valid email address";
  if (f.password.length < 6) e.password = "Use at least 6 characters";
  return e;
}

export function validateSignIn(f) {
  const e = {};
  if (!EMAIL.test(f.email.trim())) e.email = "Enter a valid email address";
  if (!f.password) e.password = "Password is required";
  return e;
}

export function validateItem(f) {
  const e = {};
  if (!f.item_code.trim()) e.item_code = "Item code is required";
  else if (f.item_code.trim().length > 20) e.item_code = "Use 20 characters or fewer";
  if (!f.name.trim()) e.name = "Item name is required";
  if (!f.category) e.category = "Choose a category";
  return e;
}
