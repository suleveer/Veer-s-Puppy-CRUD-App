import React, { useEffect, useState } from 'react';
import axios from 'axios';

export default function Puppies() {
    const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL, // loaded from .env
});

  const [puppies, setPuppies] = useState([]);     // full list from GET /api/puppies (array)
  const [filtered, setFiltered] = useState([]);   // search results
  const [loading, setLoading] = useState(true);

  // search
  const [search, setSearch] = useState('');

  // inline edit
  const [editingId, setEditingId] = useState(null);
  const [editRow, setEditRow] = useState(null);   // editable copy

  // add form
  const [form, setForm] = useState({
    name: '',
    breed: '',
    weight_lbs: '',
    arrival_date: '',   // yyyy-mm-dd
    vaccinated: false,
  });

  // ---------- helpers (types) ----------
  const toYMD = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const toDecimalString = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return n.toFixed(2); // DECIMAL(5,2)
  };

  const toBool = (v) => Boolean(v);

  // ---------- data load ----------
  const fetchPuppies = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/puppies'); // returns array
      const list = Array.isArray(res.data) ? res.data : [];
      setPuppies(list);
      setFiltered(applySearch(list, search));
    } catch (e) {
      console.error('GET /api/puppies failed', e);
      setPuppies([]);
      setFiltered([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPuppies(); }, []);

  // ---------- search ----------
  const applySearch = (list, q) => {
    const query = q.trim().toLowerCase();
    if (!query) return list;
    return list.filter(p => (p.name || '').toLowerCase().includes(query));
  };

  useEffect(() => {
    setFiltered(applySearch(puppies, search));
  }, [search, puppies]);

  // ---------- inline edit ----------
  const startEdit = (p) => {
    setEditingId(p.id);
    setEditRow({
      id: p.id,
      name: p.name ?? '',
      breed: p.breed ?? '',
      weight_lbs: p.weight_lbs ?? '',
      arrival_date: toYMD(p.arrival_date),
      vaccinated: !!p.vaccinated,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRow(null);
  };

  const handleEditField = (e) => {
    const { name, value, type, checked } = e.target;
    setEditRow(r => ({ ...r, [name]: type === 'checkbox' ? checked : value }));
  };

  const saveEdit = async (id) => {
    // Build payload with correct types; PUT returns 204 (no body)
    const payload = {};
    if (editRow.name !== undefined)         payload.name = (editRow.name || '').trim();
    if (editRow.breed !== undefined)        payload.breed = editRow.breed?.trim() || null;
    if (editRow.weight_lbs !== undefined)   payload.weight_lbs = toDecimalString(editRow.weight_lbs);
    if (editRow.arrival_date !== undefined) {
      payload.arrival_date = editRow.arrival_date ? new Date(editRow.arrival_date) : undefined;
    }
    if (editRow.vaccinated !== undefined)   payload.vaccinated = toBool(editRow.vaccinated);

    try {
      await api.put(`/api/puppies/${id}`, payload); // 204
      // Optimistic local update (since server doesn't return the row)
      setPuppies(prev => prev.map(p => {
        if (p.id !== id) return p;
        return {
          ...p,
          name: payload.name ?? p.name,
          breed: Object.prototype.hasOwnProperty.call(payload, 'breed') ? payload.breed : p.breed,
          weight_lbs: Object.prototype.hasOwnProperty.call(payload, 'weight_lbs') ? payload.weight_lbs : p.weight_lbs,
          arrival_date: Object.prototype.hasOwnProperty.call(payload, 'arrival_date')
            ? (payload.arrival_date || p.arrival_date)
            : p.arrival_date,
          vaccinated: Object.prototype.hasOwnProperty.call(payload, 'vaccinated') ? payload.vaccinated : p.vaccinated,
        };
      }));
      cancelEdit();
    } catch (e) {
      console.error('PUT /api/puppies/:id failed', e);
    }
  };

  const deleteRow = async (id) => {
    if (!confirm('Delete this puppy?')) return;
    try {
      await api.delete(`/api/puppies/${id}`); // 204
      setPuppies(prev => prev.filter(p => p.id !== id));
    } catch (e) {
      console.error('DELETE /api/puppies/:id failed', e);
    }
  };

  // ---------- add form ----------
  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    const payload = {
      name: (form.name || '').trim(),
      breed: form.breed?.trim() || null,
      weight_lbs: toDecimalString(form.weight_lbs),
      arrival_date: form.arrival_date ? new Date(form.arrival_date) : undefined,
      vaccinated: toBool(form.vaccinated),
    };
    if (!payload.name) {
      alert('Name is required.');
      return;
    }
    try {
      const res = await api.post('/api/puppies', payload); // 201 + created object
      const created = res.data;
      setPuppies(prev => [created, ...prev]);
      setForm({ name: '', breed: '', weight_lbs: '', arrival_date: '', vaccinated: false });
    } catch (e) {
      console.error('POST /api/puppies failed', e);
    }
  };

  // ---------- render ----------
  return (
    <div style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px', fontFamily: 'system-ui, Arial, sans-serif' }}>
      <h2>Puppies</h2>

      {/* search */}
      <div style={{ marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '8px 12px', width: '100%', maxWidth: 320, border: '1px solid #ccc', borderRadius: 4 }}
        />
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 24 }}>
          <thead>
            <tr>
              <th style={th}>Name</th>
              <th style={th}>Breed</th>
              <th style={th}>Weight (lbs)</th>
              <th style={th}>Arrival Date</th>
              <th style={th}>Vaccinated</th>
              <th style={th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(Array.isArray(filtered) ? filtered : []).map((p) => {
              const isEditing = editingId === p.id;
              return (
                <tr key={p.id}>
                  <td style={td}>
                    {isEditing ? (
                      <input name="name" value={editRow.name} onChange={handleEditField} />
                    ) : p.name}
                  </td>
                  <td style={td}>
                    {isEditing ? (
                      <input name="breed" value={editRow.breed} onChange={handleEditField} />
                    ) : (p.breed || '—')}
                  </td>
                  <td style={td}>
                    {isEditing ? (
                      <input
                        name="weight_lbs"
                        type="number"
                        step="0.01"
                        value={editRow.weight_lbs ?? ''}
                        onChange={handleEditField}
                        style={{ width: 110 }}
                      />
                    ) : (p.weight_lbs ?? '—')}
                  </td>
                  <td style={td}>
                    {isEditing ? (
                      <input
                        name="arrival_date"
                        type="date"
                        value={editRow.arrival_date}
                        onChange={handleEditField}
                        style={{ width: 160 }}
                      />
                    ) : (toYMD(p.arrival_date) || '—')}
                  </td>
                  <td style={tdCenter}>
                    {isEditing ? (
                      <input
                        name="vaccinated"
                        type="checkbox"
                        checked={!!editRow.vaccinated}
                        onChange={handleEditField}
                        aria-label="Vaccinated"
                      />
                    ) : (p.vaccinated ? 'Yes' : 'No')}
                  </td>
                  <td style={td}>
                    {isEditing ? (
                      <>
                        <button onClick={() => saveEdit(p.id)}>Save</button>
                        <button onClick={cancelEdit} style={{ marginLeft: 8 }}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => startEdit(p)}>Edit</button>
                        <button onClick={() => deleteRow(p.id)} style={{ marginLeft: 8 }}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td style={td} colSpan={6}>No puppies found.</td></tr>
            )}
          </tbody>
        </table>
      )}

      <h3>Add a Puppy</h3>
      <form onSubmit={submitAdd} style={{ display: 'grid', gap: 12, maxWidth: 600 }}>
        <div style={row}>
          <label style={label}>Name*</label>
          <input name="name" value={form.name} onChange={handleFormChange} required />
        </div>
        <div style={row}>
          <label style={label}>Breed</label>
          <input name="breed" value={form.breed} onChange={handleFormChange} />
        </div>
        <div style={row}>
          <label style={label}>Weight (lbs)</label>
          <input name="weight_lbs" type="number" step="0.01" value={form.weight_lbs} onChange={handleFormChange} />
        </div>
        <div style={row}>
          <label style={label}>Arrival Date</label>
          <input name="arrival_date" type="date" value={form.arrival_date} onChange={handleFormChange} />
        </div>
        <div style={row}>
          <label style={label}>Vaccinated</label>
          <input name="vaccinated" type="checkbox" checked={form.vaccinated} onChange={handleFormChange} />
        </div>
        <div>
          <button type="submit">Add Puppy</button>
        </div>
      </form>
    </div>
  );
}

// styles
const th = { borderBottom: '1px solid #ddd', textAlign: 'left', padding: '8px' };
const td = { borderBottom: '1px solid #f0f0f0', padding: '8px' };
const tdCenter = { ...td, textAlign: 'center' };
const row = { display: 'grid', gridTemplateColumns: '160px 1fr', alignItems: 'center', gap: 8 };
const label = { fontWeight: 600 };
