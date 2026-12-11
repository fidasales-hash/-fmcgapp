'use client';
import { useEffect, useRef, useState } from 'react';
import type { Product } from '@/lib/types';
import EditableCell from '@/components/EditableCell';
import { variantLabel } from '@/lib/variants';
import { photoSrc } from '@/lib/photoSrc';

// The row of colour / flavour choices on a shop card.
// Customers: tap a chip to switch the card to that colour.
// Edit mode: also name/rename it, pick a dot colour, add a colour, leave the
// group, or join another product into this card.
export type VariantEdit = {
  rename: (p: Product, name: string) => Promise<boolean>;
  setColor: (p: Product, color: string) => void;
  add: (from: Product, name: string) => Promise<string | void>; // resolves to the new colour's id
  leave: (p: Product) => void;
  join: (into: Product, otherId: string) => void;
  joinOptions: { id: string; label: string }[];
};

function Chip({ p, on, onClick }: { p: Product; on: boolean; onClick: () => void }) {
  const out = p.inStock === false;
  const name = p.variantName || 'Unnamed';
  if (p.variantColor) {
    return (
      <button type="button" className={`vb-dot${on ? ' on' : ''}${out ? ' out' : ''}`} style={{ background: p.variantColor }}
        title={out ? `${name} (sold out)` : name} aria-label={out ? `${name}, sold out` : name} aria-pressed={on} onClick={onClick} />
    );
  }
  return (
    <button type="button" className={`vb-chip${on ? ' on' : ''}${out ? ' out' : ''}`} aria-pressed={on}
      aria-label={out ? `${name}, sold out` : name} onClick={onClick}>{name}</button>
  );
}

export default function VariantBar({ group, selected, onSelect, edit }: {
  // edit.add's new id is passed to onSelect, so the card switches to the new colour.
  group: Product[];
  selected: Product;
  onSelect: (id: string) => void;
  edit?: VariantEdit;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [joining, setJoining] = useState(false);
  const label = variantLabel(selected.category);
  const grouped = group.length > 1;

  if (!edit) {
    if (!grouped && !selected.variantName) return null;
    return (
      <div className="vb">
        <p className="vb-label vb-one">{label}: <b>{selected.variantName || '—'}</b></p>
      </div>
    );
  }

  // Edit mode. With no name yet, "+" first names this one; after that it adds a colour.
  const naming = !selected.variantName && !grouped;
  async function submitNew() {
    const name = newName.trim();
    if (!name || saving || !edit) return;
    setSaving(true);
    try {
      if (naming) await edit.rename(selected, name);
      else { const id = await edit.add(selected, name); if (id) onSelect(id); }
      setAdding(false); setNewName('');
    } finally { setSaving(false); }
  }

  return (
    <div className="vb vb-edit">
      <p className="vb-label">{grouped || selected.variantName
        ? <>{label}s · editing <b>{selected.variantName || 'unnamed'}</b></>
        : `${label}s: none yet`}</p>
      <div className="vb-chips">
        {!grouped && selected.variantName && group.map(p => <Chip key={p.id} p={p} on={p.id === selected.id} onClick={() => onSelect(p.id)} />)}
        {adding ? (
          <input className="vb-new" autoFocus value={newName} disabled={saving}
            placeholder={naming ? `Name this one, e.g. ${label === 'Flavour' ? 'Lemon' : 'Red'}` : `New ${label.toLowerCase()}, e.g. ${label === 'Flavour' ? 'Berry' : 'Pink'}`}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') submitNew(); if (e.key === 'Escape') { setAdding(false); setNewName(''); } }}
            onBlur={() => { if (!newName.trim()) setAdding(false); }} />
        ) : (
          <button type="button" className="vb-add" onClick={() => setAdding(true)}>
            {naming ? `+ ${label} / option` : `+ ${label}`}
          </button>
        )}
        {!adding && !grouped && edit.joinOptions.length > 0 && !joining && (
          <button type="button" className="vb-link" onClick={() => setJoining(true)} title="Show another product as a colour of this card">⧉ Join…</button>
        )}
        {adding && <button type="button" className="vb-ok" disabled={saving || !newName.trim()} onMouseDown={e => e.preventDefault()} onClick={submitNew}>{saving ? '…' : naming ? 'Save' : 'Add'}</button>}
      </div>
      {(grouped || selected.variantName) && (
        <div className="vb-tools">
          <span className="vb-rename">
            <EditableCell value={selected.variantName ?? ''} display={selected.variantName || '+ Name'} onSave={v => v ? edit.rename(selected, v) : Promise.resolve(false)} />
          </span>
          <label className="vb-color" title="Dot colour (optional)">
            <input type="color" value={selected.variantColor || '#cccccc'} onChange={e => edit.setColor(selected, e.target.value)} aria-label="Dot colour" />
          </label>
          {selected.variantColor && <button type="button" className="vb-link" onClick={() => edit.setColor(selected, '')} title="Show as a word instead of a dot">no dot</button>}
          {grouped && <button type="button" className="vb-link" onClick={() => edit.leave(selected)} title="Make this its own product again">Leave group</button>}
        </div>
      )}
      {joining && !grouped && (
        <select className="vb-join" value="" autoFocus aria-label="Join another product into this card"
          onBlur={() => setJoining(false)}
          onChange={e => { if (e.target.value) { setJoining(false); edit.join(selected, e.target.value); } }}>
          <option value="">⧉ Join another product as a {label.toLowerCase()}…</option>
          {edit.joinOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )}
    </div>
  );
}

// D: a strip of tiny colour photos along the bottom of the main photo.
// Fits as many as the card is wide; the rest go behind "+N".
const THUMB = 28, GAP = 4, PAD = 6;

function Thumb({ p, on, onPick }: { p: Product; on: boolean; onPick: (id: string) => void }) {
  const out = p.inStock === false;
  const name = p.variantName || 'Unnamed';
  const style = p.photoUrl ? undefined : { background: p.variantColor || '#eeeeee' };
  return (
    <button type="button" className={`vs-th${on ? ' on' : ''}${out ? ' out' : ''}`} style={style}
      title={out ? `${name} (sold out)` : name} aria-label={out ? `${name}, sold out` : name} aria-pressed={on}
      onClick={e => { e.stopPropagation(); onPick(p.id); }}>
      {p.photoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={photoSrc(p.photoUrl, 96)} alt="" loading="lazy" />
        : !p.variantColor && <span>{name.charAt(0).toUpperCase()}</span>}
    </button>
  );
}

export function VariantStrip({ group, selected, onSelect }: {
  group: Product[];
  selected: Product;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [cap, setCap] = useState(group.length);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCap(Math.max(2, Math.floor((el.clientWidth - 2 * PAD + GAP) / (THUMB + GAP))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.parentElement?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  const label = variantLabel(selected.category);
  const fits = group.length <= cap;
  let shown = fits ? group : group.slice(0, cap - 1);
  // Keep the chosen colour in view.
  if (!shown.some(p => p.id === selected.id)) shown = [...shown.slice(0, -1), selected];
  const hidden = group.length - shown.length;
  const pick = (id: string) => { setOpen(false); onSelect(id); };

  return (
    <>
      {open && (
        <div className="vs-pop" role="group" aria-label={`Pick a ${label.toLowerCase()}`} onClick={e => e.stopPropagation()}>
          <p>Pick a {label.toLowerCase()}</p>
          <div className="vs-pop-list">
            {group.map(p => (
              <button key={p.id} type="button" className={`vs-pop-item${p.id === selected.id ? ' on' : ''}${p.inStock === false ? ' out' : ''}`}
                onClick={e => { e.stopPropagation(); pick(p.id); }}>
                <span className={`vs-th${p.inStock === false ? ' out' : ''}`} style={p.photoUrl ? undefined : { background: p.variantColor || '#eeeeee' }} aria-hidden="true">
                  {p.photoUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={photoSrc(p.photoUrl, 96)} alt="" loading="lazy" />
                    : !p.variantColor && (p.variantName || 'U').charAt(0).toUpperCase()}
                </span>
                <span>{p.variantName || 'Unnamed'}{p.inStock === false ? ' · sold out' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div ref={ref} className="vs" role="group" aria-label={`${label}s`} onClick={e => e.stopPropagation()}
        onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
        {shown.map(p => <Thumb key={p.id} p={p} on={p.id === selected.id} onPick={pick} />)}
        {hidden > 0 && (
          <button type="button" className={`vs-th vs-more${open ? ' on' : ''}`} aria-expanded={open}
            aria-label={`${hidden} more ${label.toLowerCase()}s`} title={`See all ${group.length}`}
            onClick={e => { e.stopPropagation(); setOpen(o => !o); }}>+{hidden}</button>
        )}
      </div>
    </>
  );
}
