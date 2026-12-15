import { useState, type FormEvent } from 'react';

export interface RecordField {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'computed';
  required?: boolean;
  options?: { value: string; label: string }[];
  compute?: (values: Record<string, string>) => string;
}
export interface RecordColumn { key: string; label: string; }
export type ManagedRecord = { id: string };

interface RecordManagerProps<T extends ManagedRecord> {
  title: string; description: string; createLabel: string; fields: RecordField[]; columns: RecordColumn[];
  rows: T[]; onSave: (values: Record<string, string | number>, id?: string) => void | boolean; onDelete: (id: string) => void;
}

export default function RecordManager<T extends ManagedRecord>({ title, description, createLabel, fields, columns, rows, onSave, onDelete }: RecordManagerProps<T>) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | undefined>();
  const [values, setValues] = useState<Record<string, string>>({});
  const beginCreate = () => { setEditing(undefined); setValues(Object.fromEntries(fields.map((field) => [field.name, '']))); setOpen(true); };
  const beginEdit = (row: T) => {
    const record = row as Record<string, unknown>;
    setEditing(row.id);
    setValues(Object.fromEntries(fields.map((field) => [field.name, String(record[field.name] ?? '')])));
    setOpen(true);
  };
  const exportCsv = () => {
    const escapeCell = (value: unknown) => {
      let text = String(value ?? '');
      // Neutralize spreadsheet formula prefixes before quoting user-controlled values.
      if (/^[=+@\\-\\t\\r]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const csv = [
      columns.map((column) => escapeCell(column.label)).join(','),
      ...rows.map((row) => {
        const record = row as Record<string, unknown>;
        return columns.map((column) => escapeCell(record[column.key])).join(',');
      }),
    ].join('\\r\\n');
    const blob = new Blob([\\uFEFF, csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result: Record<string, string | number> = {};
    for (const field of fields) {
      const value = values[field.name] ?? '';
      result[field.name] = field.type === 'number' ? Number(value) : field.type === 'computed' ? (field.compute?.(values) ?? '') : value;
    }
    const saved = onSave(result, editing);
    if (saved === false) return;
    setOpen(false); setEditing(undefined);
  };
  return <section className="panel record-manager">
    <div className="panel__header"><div><h2 className="panel__title">{title}</h2><p className="panel__description">{description}</p></div><div className="record-form__actions"><button className="btn btn--secondary" type="button" onClick={exportCsv} disabled={rows.length === 0}>Export CSV</button><button className="btn btn--primary" type="button" onClick={beginCreate}>{createLabel}</button></div></div>
    {open && <form className="record-form" onSubmit={submit}>
      <h3>{editing ? 'Edit record' : createLabel}</h3>
      <div className="record-form__grid">{fields.map((field) => <label className="record-field" key={field.name}><span>{field.label}</span>
        {field.type === 'select' ? <select required={field.required !== false} value={values[field.name] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}><option value="">Choose…</option>{(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'computed' ? <input type="text" readOnly value={field.compute?.(values) ?? ''} aria-label={field.label} /> : <input required={field.required !== false} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined} step={field.type === 'number' ? 'any' : undefined} value={values[field.name] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} />}
      </label>)}</div>
      <div className="record-form__actions"><button className="btn btn--primary" type="submit">{editing ? 'Save changes' : 'Save record'}</button><button className="btn btn--secondary" type="button" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>}
    {rows.length === 0 ? <p className="empty-state">No records yet. Add your first one above.</p> : <div className="table-scroll"><table className="data-table"><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}<th>Actions</th></tr></thead><tbody>{rows.map((row) => { const record = row as Record<string, unknown>; return <tr key={row.id}>{columns.map((column) => <td key={column.key} data-label={column.label}>{String(record[column.key] ?? '')}</td>)}<td className="data-table__actions"><div className="row-actions"><button className="btn btn--ghost btn--icon" type="button" aria-label={`Edit ${row.id}`} onClick={() => beginEdit(row)}>Edit</button><button className="btn btn--ghost btn--icon" type="button" aria-label={`Delete ${row.id}`} onClick={() => { if (window.confirm('Delete this record? This cannot be undone.')) onDelete(row.id); }}>Delete</button></div></td></tr>; })}</tbody></table></div>}
  </section>;
}
