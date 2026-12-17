import { supabase } from "../supabaseClient";

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// Errors raised on purpose by the database rules; anything else is treated as "no connection"
export function isRuleError(err) {
  const msg = err?.message || "";
  return /^(NOT_ALLOWED|ITEM_UNAVAILABLE|INVALID_DATE|MISSING_FIELD|NOT_BORROWED)/.test(msg) || /^(23|22|42)/.test(err?.code || "");
}

export function friendlyError(err) {
  const msg = err?.message || "";
  if (msg.startsWith("ITEM_UNAVAILABLE")) return "Item is currently borrowed.";
  if (msg.startsWith("NOT_ALLOWED")) return "Only the lab custodian can do this.";
  if (msg.startsWith("INVALID_DATE")) return "Check the dates: the due date must be after the borrow date.";
  if (msg.startsWith("MISSING_FIELD")) return "Student number and name are required.";
  if (msg.startsWith("NOT_BORROWED")) return "This item is not currently borrowed.";
  if (err?.code === "23505") return "That item code already exists.";
  if (/student_no_check/.test(msg)) return "Check the ID number: use letters, numbers or dashes only.";
  if (/borrowers_student_no_key|duplicate key.*student_no/.test(msg)) return "That ID number is already registered.";
  if (/Invalid login credentials/i.test(msg)) return "Email or password is incorrect.";
  if (/Email not confirmed/i.test(msg)) return "Confirm your email first, then sign in.";
  if (/already registered/i.test(msg)) return "An account with this email already exists.";
  if (/fetch|network/i.test(msg)) return "No connection. Check your internet and try again.";
  return msg || "Something went wrong. Please try again.";
}

export const getSession = async () => (await supabase.auth.getSession()).data.session;
export const onAuthChange = (cb) => supabase.auth.onAuthStateChange((_e, session) => cb(session)).data.subscription;
export const signIn = async ({ email, password }) => check(await supabase.auth.signInWithPassword({ email: email.trim(), password }));
export const signOut = () => supabase.auth.signOut();
export async function signUp({ email, password, full_name, student_no, program }) {
  return check(
    await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: full_name.trim(), student_no: student_no.trim(), program: program.trim() } },
    })
  );
}

export async function fetchMe(userId) {
  return check(await supabase.from("borrowers").select("borrower_id, student_no, full_name, program, role").eq("user_id", userId).maybeSingle());
}

export async function fetchItems() {
  return check(await supabase.from("items").select("*").neq("status", "ARCHIVED").order("name"));
}

// RLS only returns borrower names to the custodian
export async function fetchOpenLoans() {
  return check(
    await supabase
      .from("transactions")
      .select("transaction_id, item_id, borrow_date, due_date, condition_notes, borrowers(full_name, student_no)")
      .is("return_date", null)
  );
}

export async function fetchMyLoans(borrowerId) {
  return check(
    await supabase
      .from("transactions")
      .select("transaction_id, item_id, borrow_date, due_date, items(name, item_code)")
      .eq("borrower_id", borrowerId)
      .is("return_date", null)
      .order("due_date")
  );
}

export async function fetchHistory(itemId) {
  return check(
    await supabase
      .from("transactions")
      .select("transaction_id, borrow_date, due_date, return_date, borrowers(full_name)")
      .eq("item_id", itemId)
      .order("borrow_date", { ascending: false })
      .limit(20)
  );
}

export async function findBorrower(studentNo) {
  return check(await supabase.from("borrowers").select("full_name, program").eq("student_no", studentNo).maybeSingle());
}

export async function borrowItem(op) {
  const p = op.payload;
  return check(
    await supabase.rpc("borrow_item", {
      p_client_id: op.id, p_item_id: p.item_id, p_student_no: p.student_no, p_full_name: p.full_name,
      p_program: p.program || null, p_borrow_date: p.borrow_date, p_due_date: p.due_date, p_notes: p.notes || null,
    })
  );
}

export async function returnItem(op) {
  const p = op.payload;
  return check(
    await supabase.rpc("return_item", { p_client_id: op.id, p_item_id: p.item_id, p_return_date: p.return_date, p_notes: p.notes || null })
  );
}

export async function saveItem(item) {
  const row = {
    item_code: item.item_code.trim().toUpperCase(),
    name: item.name.trim(),
    category: item.category,
    location: item.location.trim() || null,
  };
  if (item.item_id) return check(await supabase.from("items").update(row).eq("item_id", item.item_id).select().single());
  return check(await supabase.from("items").insert(row).select().single());
}

export async function archiveItem(itemId) {
  return check(await supabase.from("items").update({ status: "ARCHIVED" }).eq("item_id", itemId).eq("status", "AVAILABLE"));
}
