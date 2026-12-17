import { useState } from "react";
import { AppBar, Notice, SelectInput, TextInput } from "../components/ui";
import { validateItem } from "../lib/validation";
import { archiveItem, friendlyError, saveItem } from "../lib/api";

const CATEGORIES = ["Electronics", "Calculators", "Books", "Tools", "Other"];

export default function ItemFormScreen({ item, online, onCancel, onSaved }) {
  const editing = Boolean(item);
  const [f, setF] = useState({
    item_id: item?.item_id, item_code: item?.item_code || "", name: item?.name || "", category: item?.category || "", location: item?.location || "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    const errs = validateItem(f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFormError("");
    try {
      await saveItem(f);
      onSaved(editing ? "Item updated" : "Item added");
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    setBusy(true);
    try {
      await archiveItem(f.item_id);
      onSaved("Item archived", true);
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <AppBar title={editing ? "Edit item" : "Add item"} onBack={onCancel} />
      <form className="content form" onSubmit={submit} noValidate>
        {!online && <Notice tone="error">Adding or editing items needs an internet connection.</Notice>}
        {formError && <Notice tone="error">{formError}</Notice>}
        <TextInput label="Item code" required value={f.item_code} onChange={set("item_code")} error={errors.item_code} placeholder="e.g. EL-021" maxLength={20} autoCapitalize="characters" />
        <TextInput label="Item name" required value={f.name} onChange={set("name")} error={errors.name} placeholder="e.g. Digital Multimeter" maxLength={100} />
        <SelectInput label="Category" required value={f.category} onChange={set("category")} error={errors.category}>
          <option value="">Choose a category</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </SelectInput>
        <TextInput label="Location" value={f.location} onChange={set("location")} placeholder="e.g. Cabinet B" maxLength={60} />
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary grow" disabled={busy || !online}>{busy ? "Saving…" : "Save item"}</button>
        </div>
        {editing && item.status === "AVAILABLE" && (
          <button type="button" className="link-btn danger center-block" onClick={archive} disabled={busy || !online}>Archive this item</button>
        )}
      </form>
    </div>
  );
}
