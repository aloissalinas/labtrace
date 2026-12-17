// Offline copy of the data + queue of borrows/returns made without internet.
// Stored in localStorage so it survives closing the app.
const K = { cache: "labtrace.cache", queue: "labtrace.queue", conflicts: "labtrace.conflicts", synced: "labtrace.lastSynced" };

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: keep working online only
  }
}

export const newId = () =>
  crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

export const getCache = () => read(K.cache, null);
export const setCache = (data) => write(K.cache, data);

export const getQueue = () => read(K.queue, []);
export const setQueue = (q) => write(K.queue, q);
export function enqueue(op) {
  const q = getQueue();
  q.push(op);
  setQueue(q);
  return q;
}

export const getConflicts = () => read(K.conflicts, []);
export const setConflicts = (c) => write(K.conflicts, c);

export const getLastSynced = () => read(K.synced, null);
export const setLastSynced = (t) => write(K.synced, t);

export function clearUserData() {
  Object.values(K).forEach((k) => localStorage.removeItem(k));
}

// Apply queued records to the list so they show before they are uploaded
export function applyQueue(items, loans, queue) {
  const byId = new Map(items.map((i) => [i.item_id, { ...i }]));
  const loanMap = { ...loans };
  for (const op of queue) {
    const it = byId.get(op.payload.item_id);
    if (!it) continue;
    if (op.type === "borrow") {
      it.status = "BORROWED";
      it.current_due_date = op.payload.due_date;
      it.pending = true;
      loanMap[it.item_id] = {
        item_id: it.item_id, borrow_date: op.payload.borrow_date, due_date: op.payload.due_date,
        condition_notes: op.payload.notes, borrowers: { full_name: op.payload.full_name, student_no: op.payload.student_no }, pending: true,
      };
    } else {
      it.status = "AVAILABLE";
      it.current_due_date = null;
      it.pending = true;
      delete loanMap[it.item_id];
    }
  }
  return { items: [...byId.values()], loans: loanMap };
}
