import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./api";
import * as off from "./offline";

// Loads items and loans, keeps an offline copy, and uploads the queue when back online
export default function useLabData(me) {
  const isCustodian = me?.role === "CUSTODIAN";
  const [base, setBase] = useState(() => off.getCache() || { items: [], loans: {}, myLoans: [] });
  const [queue, setQueueState] = useState(off.getQueue);
  const [conflicts, setConflictsState] = useState(off.getConflicts);
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(!off.getCache());
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState(off.getLastSynced);
  const flushing = useRef(false);

  const updateQueue = (q) => { off.setQueue(q); setQueueState(q); };
  const updateConflicts = (c) => { off.setConflicts(c); setConflictsState(c); };

  const reload = useCallback(async () => {
    if (!me) return;
    try {
      const [items, loans, myLoans] = await Promise.all([
        api.fetchItems(),
        isCustodian ? api.fetchOpenLoans() : Promise.resolve([]),
        me.borrower_id ? api.fetchMyLoans(me.borrower_id) : Promise.resolve([]),
      ]);
      const data = { items, loans: Object.fromEntries(loans.map((l) => [l.item_id, l])), myLoans };
      off.setCache(data);
      setBase(data);
      const t = new Date().toISOString();
      off.setLastSynced(t);
      setLastSynced(t);
      setOnline(true);
    } catch {
      setOnline(false);
    } finally {
      setLoading(false);
    }
  }, [me, isCustodian]);

  // Upload in the order the records were made
  const flush = useCallback(async () => {
    if (!navigator.onLine) { setOnline(false); setLoading(false); return; }
    if (flushing.current) return;
    flushing.current = true;
    setSyncing(true);
    let q = off.getQueue();
    const newConflicts = [];
    try {
      while (q.length) {
        const op = q[0];
        try {
          await (op.type === "borrow" ? api.borrowItem(op) : api.returnItem(op));
        } catch (err) {
          if (!api.isRuleError(err)) break; // still offline – try again later
          // rejected by the rules (e.g. item lent from another phone meanwhile): move to Needs review
          newConflicts.push({ ...op, error: api.friendlyError(err), failed_at: new Date().toISOString() });
        }
        q = q.slice(1);
        updateQueue(q);
      }
      if (newConflicts.length) updateConflicts([...off.getConflicts(), ...newConflicts]);
    } finally {
      flushing.current = false;
      setSyncing(false);
      await reload();
    }
  }, [reload]);

  useEffect(() => {
    if (!me) return;
    flush();
    const up = () => { setOnline(true); flush(); };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, [me, flush]);

  // Returns "saved" | "queued"; throws on a rule error so the form can show it
  const record = useCallback(async (type, payload) => {
    const op = { id: off.newId(), type, payload, created_at: new Date().toISOString() };
    if (navigator.onLine) {
      try {
        await (type === "borrow" ? api.borrowItem(op) : api.returnItem(op));
        await reload();
        return "saved";
      } catch (err) {
        if (api.isRuleError(err)) throw err;
      }
    }
    updateQueue(off.enqueue(op));
    setOnline(false);
    return "queued";
  }, [reload]);

  const { items, loans } = off.applyQueue(base.items, base.loans, queue);
  return {
    items, loans, myLoans: base.myLoans, loading, online, syncing, lastSynced,
    pending: queue.length, conflicts,
    reload, flush, record,
    dismissConflict: (id) => updateConflicts(off.getConflicts().filter((c) => c.id !== id)),
  };
}
