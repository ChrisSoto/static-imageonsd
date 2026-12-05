'use client';
/* Uploaded artwork and provider photos use native image elements. */
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { exportMockup } from './mockup-export';
import PricingPanel from './pricing-panel';
import { garmentViews, mockupFonts, viewLabels } from '../../lib/designer/mockup-model.mjs';
import { mockupDecorationEstimate, formatMoney } from '../../lib/designer/pricing.mjs';
const methods = ['DTF', 'DTG', 'Embroidery'];
const garmentTypes = [
    { id: 'tshirt', label: 'T-shirt', description: 'Next Level 3600', prefix: 'NL3600' },
    { id: 'hoodie', label: 'Hoodie', description: 'Gildan 18000 · crewneck sweatshirt', prefix: '18000' },
    { id: 'polo', label: 'Polo', description: 'Port Authority K500', prefix: 'K500' },
    { id: 'hat', label: 'Hat', description: 'Port Authority Flexfit 110', prefix: 'C110' },
];
const positions = [{ name: 'Left chest', x: 62, y: 34, width: 19 }, { name: 'Right chest', x: 38, y: 34, width: 19 }, { name: 'Center', x: 50, y: 44, width: 34 }, { name: 'Full front / back', x: 50, y: 48, width: 52 }, { name: 'Custom', x: 50, y: 45, width: 30 }];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
// The torso spans about 48% of the supplier photo, excluding sleeves and margins.
// Treat that seam-to-seam span as 16 inches, rather than measuring the whole artboard.
const shirtWidthInches = 16;
const torsoWidthPercent = 48;
const widthInches = (width) => width / torsoWidthPercent * shirtWidthInches;
const widthPercent = (inches) => inches / shirtWidthInches * torsoWidthPercent;
async function readArtwork(file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
        throw Error('Use PNG, JPEG, or WebP artwork.');
    if (file.size > 10 * 1024 * 1024)
        throw Error('Each artwork image must be 10 MB or smaller.');
    const bitmap = await createImageBitmap(file);
    try {
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx)
            throw Error('Could not load image.');
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', .9);
    }
    finally {
        bitmap.close();
    }
}
export default function Design() {
    const [query, setQuery] = useState(''), [styles, setStyles] = useState([]), [total, setTotal] = useState(0), [searchError, setSearchError] = useState('');
    const [activeGarmentType, setActiveGarmentType] = useState(null);
    const [product, setProduct] = useState(null), [selectedColor, setSelectedColor] = useState(''), [productError, setProductError] = useState(''), [loadingProduct, setLoadingProduct] = useState(false);
    const [views, setViews] = useState(['front']), [activeView, setActiveView] = useState('front'), [failedViews, setFailedViews] = useState([]);
    const [layers, setLayers] = useState([]), [selectedLayer, setSelectedLayer] = useState('');
    const [pendingPosition, setPendingPosition] = useState('Left chest'), [pendingMethod, setPendingMethod] = useState('DTF');
    const [quantity, setQuantity] = useState(1);
    const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
    const fileInput = useRef(null), requestId = useRef(0), dirtyRef = useRef(false);
    dirtyRef.current = dirty;
    const interaction = useRef(null);
    const color = product?.colors.find(c => c.code === selectedColor);
    const photos = product ? garmentViews(product, selectedColor) : {};
    const selected = layers.find(l => l.id === selectedLayer);
    const quotePosition = positions.find(p => p.name === (selected?.position || pendingPosition)) || positions[0];
    const estimate = mockupDecorationEstimate({
        product,
        layers,
        method: selected?.method || pendingMethod,
        placement: selected?.position || pendingPosition,
        widthInches: widthInches(selected?.width ?? quotePosition.width),
        quantity,
        activeView,
    });
    const markDirty = () => { setDirty(true); setMessage(''); };
    function edit(id, change) { setLayers(items => items.map(l => l.id === id ? { ...l, ...change } : l)); markDirty(); }
    useEffect(() => { const c = new AbortController(); const timer = setTimeout(async () => { try {
        const r = await fetch('/api/designer/catalog?' + new URLSearchParams({ q: query.trim(), limit: '12' }), { signal: c.signal });
        const data = await r.json();
        if (!r.ok)
            throw Error(data.error || 'Garment search unavailable.');
        const exactType = garmentTypes.find(type => type.prefix === query.trim().toUpperCase());
        setStyles(exactType ? (data.styles || []).filter(code => code === exactType.prefix) : (data.styles || []));
        setTotal(data.total || 0);
        setSearchError('');
    }
    catch (e) {
        if (!c.signal.aborted)
            setSearchError(e.message);
    } }, 300); return () => { clearTimeout(timer); c.abort(); }; }, [query, activeGarmentType]);
    useEffect(() => { const warn = (e) => { if (dirtyRef.current) {
        e.preventDefault();
    } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, []);
    async function chooseStyle(style) {
        if (layers.length && !window.confirm('Change garment and clear the current artwork?'))
            return;
        const request = ++requestId.current;
        setLoadingProduct(true);
        setProductError('');
        try {
            const r = await fetch('/api/designer/catalog?' + new URLSearchParams({ style }));
            const data = await r.json();
            if (!r.ok)
                throw Error(data.error || 'Could not load garment.');
            if (request !== requestId.current)
                return;
            const item = data;
            const first = item.colors.find(c => c.image) || item.colors[0];
            const isCap = /caps|headwear/i.test(item.category || '');
            setProduct(item);
            setPendingMethod(isCap ? 'Embroidery' : 'DTF');
            setPendingPosition(isCap ? 'Center' : 'Left chest');
            setSelectedColor(first?.code || '');
            const allViews = Object.keys(garmentViews(item, first?.code || ''));
            setViews(allViews);
            setActiveView(allViews[0] || 'front');
            setLayers([]);
            setSelectedLayer('');
            setFailedViews([]);
            markDirty();
        }
        catch (e) {
            if (request === requestId.current)
                setProductError(e.message);
        }
        finally {
            if (request === requestId.current)
                setLoadingProduct(false);
        }
    }
    function toggleView(view) { if (views.includes(view)) {
        if (views.length === 1)
            return;
        const next = views.filter(v => v !== view);
        setViews(next);
        if (activeView === view) {
            setActiveView(next[0]);
            setSelectedLayer('');
        }
    }
    else {
        setViews(old => [...old, view]);
        setActiveView(view);
        setSelectedLayer('');
    } markDirty(); }
    function newLayer(kind, name, image = '') { const preset = positions.find(p => p.name === pendingPosition) || positions[0]; return { id: crypto.randomUUID(), view: activeView, kind, name, image, text: kind === 'text' ? 'Your text' : '', x: preset.x, y: preset.y, width: kind === 'text' ? 40 : preset.width, rotation: 0, font: 'Segoe UI', fontSize: 5, color: '#111111', bold: false, italic: false, method: pendingMethod, position: pendingPosition }; }
    async function upload(event) { const files = Array.from(event.target.files || []); event.target.value = ''; if (layers.length + files.length > 50) {
        setMessage('A mockup can contain up to 50 layers.');
        return;
    } setBusy(true); try {
        const additions = [];
        for (const file of files)
            additions.push(newLayer('image', file.name, await readArtwork(file)));
        setLayers(old => [...old, ...additions]);
        setSelectedLayer(additions.at(-1)?.id || '');
        markDirty();
    }
    catch (e) {
        setMessage(e.message);
    }
    finally {
        setBusy(false);
    } }
    function addText() { if (layers.length >= 50)
        return; const layer = newLayer('text', 'Text'); setLayers(old => [...old, layer]); setSelectedLayer(layer.id); markDirty(); }
    function begin(event, item) { if (event.button !== 0)
        return; event.preventDefault(); event.stopPropagation(); const stage = event.currentTarget.closest('.mockup-stage')?.getBoundingClientRect(); if (!stage)
        return; interaction.current = { id: item.id, pointerId: event.pointerId, mode: event.target instanceof HTMLElement && event.target.closest('.mockup-resize-handle') ? 'resize' : 'move', startX: event.clientX, startY: event.clientY, x: item.x, y: item.y, width: item.width, fontSize: item.fontSize, stageWidth: stage.width, stageHeight: stage.height }; setSelectedLayer(item.id); setActiveView(item.view); event.currentTarget.setPointerCapture(event.pointerId); }
    function move(event) { const a = interaction.current; if (!a || a.pointerId !== event.pointerId)
        return; const dx = (event.clientX - a.startX) / a.stageWidth * 100, dy = (event.clientY - a.startY) / a.stageHeight * 100; if (a.mode === 'resize') {
        const width = clamp(a.width + dx * 2, 5, 95);
        edit(a.id, { width, fontSize: clamp(a.fontSize * width / a.width, 1, 20) });
    }
    else
        edit(a.id, { x: clamp(a.x + dx, 0, 100), y: clamp(a.y + dy, 0, 100), position: 'Custom' }); }
    function finish() { interaction.current = null; }
    function openGarmentPicker(type) {
        setActiveGarmentType(type);
        setQuery(type.prefix);
        setSearchError('');
        setStyles([]);
    }
    async function download() { if (!product)
        return; setBusy(true); setMessage('Preparing final PNG…'); try {
        await exportMockup({ product, color: selectedColor, views, layers, quantity, estimate });
        setMessage('Final mockup exported as PNG.');
    }
    catch (e) {
        setMessage(e.message);
    }
    finally {
        setBusy(false);
    } }
    function reset() { if (dirty && !window.confirm('Start a new mockup and discard your current design?'))
        return; ++requestId.current; setProduct(null); setSelectedColor(''); setFailedViews([]); setPendingPosition('Left chest'); setPendingMethod('DTF'); setQuantity(1); setQuery(''); setLayers([]); setSelectedLayer(''); setViews(['front']); setActiveView('front'); setDirty(false); setMessage(''); setProductError(''); setLoadingProduct(false); }
    return <div className="mockup-page">
  <div className="page-heading"><div><div className="eyebrow">GARMENT DESIGN STUDIO</div><h1>T-Shirt Designer</h1><p>Choose a garment, add artwork and text, then download your design.</p></div><div className="designer-header-actions"><div className="designer-quote-controls"><label>Quantity<input aria-label="Mockup quantity" type="number" min="1" max="9999" step="1" value={quantity} onChange={event => { const next = Number(event.target.value); setQuantity(Number.isFinite(next) ? clamp(Math.trunc(next), 1, 9999) : 1); }}/></label><div className="designer-estimate" aria-live="polite"><small>Decoration estimate{estimate?.sides?.includes('front') && estimate?.sides?.includes('back') ? ' · front + back' : ''}</small><strong>{!product ? 'Choose a garment' : estimate ? formatMoney(estimate.totalCents) : 'Ask for pricing'}</strong><small>{estimate ? `${formatMoney(estimate.unitCents)} each · ${quantity} pieces` : 'Blank garment cost is separate'}</small></div></div><div className="detail-actions"><button disabled={busy} onClick={reset}>Reset</button><button disabled={busy || !product} onClick={() => void download()}>{busy ? 'Preparing…' : 'Download PNG'}</button></div></div></div>
  {message && <p className="designer-message" role="status" aria-live="polite">{message}</p>}
  <div className="mockup-layout">
   <fieldset className="card section mockup-controls" disabled={busy}><legend className="sr-only">Design controls</legend>
    <h2>1. Choose a garment</h2><div className="garment-type-grid">{garmentTypes.map(type => <button type="button" className="garment-type-card" key={type.id} aria-label={`${type.label}: ${type.description}`} onClick={() => openGarmentPicker(type)}><strong>{type.label}</strong><span className="garment-type-icon" aria-hidden="true">{type.id === 'tshirt' ? 'T' : type.id === 'hoodie' ? 'H' : type.id === 'polo' ? 'P' : 'C'}</span></button>)}</div>
    {searchError && <p role="status" className="warn">{searchError}</p>}
    {loadingProduct && <p role="status">Loading garment views…</p>}{productError && <p role="alert" className="warn">{productError}</p>}
    {product && <><strong>{product.brand} · {product.title}</strong><label>Garment color<select aria-label="Garment color" value={selectedColor} onChange={e => { const code = e.target.value; setSelectedColor(code); const available = garmentViews(product, code); const chosen = Object.keys(available); setViews(chosen); if (!chosen.includes(activeView))
            setActiveView(chosen[0]); setFailedViews([]); markDirty(); }}>{product.colors.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
    <h2>2. Choose views</h2><button type="button" onClick={() => { setViews(Object.keys(photos)); setFailedViews([]); markDirty(); }}>Show all views</button><div className="mockup-view-choices">{Object.entries(photos).map(([view, image]) => <label key={view} className={views.includes(view) ? 'chosen' : ''}><input type="checkbox" checked={views.includes(view)} disabled={busy || (views.length === 1 && views[0] === view)} onChange={() => toggleView(view)}/><img src={image} alt="" loading="lazy" referrerPolicy="no-referrer"/><span>{viewLabels[view] || view}</span></label>)}</div><small>Flat garment photos only. No model photos.</small></>}
    <div className="mockup-divider"/><h2>3. Add artwork or text</h2><p>Editing: <b>{viewLabels[activeView] || activeView}</b></p>
    <label>Decoration method<select value={pendingMethod} onChange={e => setPendingMethod(e.target.value)}>{methods.map(m => <option key={m}>{m}</option>)}</select></label>
    <label>Starting placement<select value={pendingPosition} onChange={e => setPendingPosition(e.target.value)}>{positions.map(p => <option key={p.name}>{p.name}</option>)}</select></label>
    <input ref={fileInput} aria-label="Artwork files" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={e => void upload(e)}/>
    <div className="mockup-add-actions"><button type="button" className="primary" disabled={!product || layers.length >= 50} onClick={() => fileInput.current?.click()}>Upload images</button><button type="button" disabled={!product || layers.length >= 50} onClick={addText}>Add text</button></div><small>PNG, JPEG, or WebP. Transparent PNG works best. Images are resized for the artboard.</small>
    {layers.filter(l => l.view === activeView).length > 0 && <><div className="mockup-divider"/><h2>Layers · {viewLabels[activeView]}</h2><div className="mockup-layer-list">{layers.filter(l => l.view === activeView).map(l => <button type="button" key={l.id} className={selectedLayer === l.id ? 'selected' : ''} onClick={() => setSelectedLayer(l.id)}>{l.kind === 'text' ? 'Text: ' + l.text : l.name}</button>)}</div></>}
    {selected && <><h2>Edit selected {selected.kind === 'text' ? 'text' : 'image'}</h2>
    {selected.kind === 'text' && <><label>Text<textarea aria-label="Design text" value={selected.text} maxLength={1000} onChange={e => edit(selected.id, { text: e.target.value })}/></label><label>Font<select aria-label="Text font" value={selected.font} onChange={e => edit(selected.id, { font: e.target.value })}>{mockupFonts.map(f => <option key={f} style={{ fontFamily: f }}>{f}</option>)}</select></label><div className="mockup-text-options"><label>Text color<input aria-label="Text color" type="color" value={selected.color} onChange={e => edit(selected.id, { color: e.target.value })}/></label><label><input type="checkbox" checked={selected.bold} onChange={e => edit(selected.id, { bold: e.target.checked })}/> Bold</label><label><input type="checkbox" checked={selected.italic} onChange={e => edit(selected.id, { italic: e.target.checked })}/> Italic</label></div><label>Text size<input aria-label="Text size" type="range" min="1" max="20" step="0.25" value={selected.fontSize} onChange={e => edit(selected.id, { fontSize: Number(e.target.value) })}/></label></>}
    <label>Placement<select value={selected.position} onChange={e => { const pos = positions.find(p => p.name === e.target.value); if (pos)
            edit(selected.id, { ...pos, position: pos.name }); }}>{positions.map(p => <option key={p.name}>{p.name}</option>)}</select></label>
    <label>Method<select value={selected.method} onChange={e => edit(selected.id, { method: e.target.value })}>{methods.map(m => <option key={m}>{m}</option>)}</select></label>
    <label>Width: {widthInches(selected.width).toFixed(1)} inches<input aria-label="Layer width in inches" type="range" min={widthInches(5)} max={widthInches(95)} step="0.1" value={widthInches(selected.width)} onChange={e => edit(selected.id, { width: widthPercent(Number(e.target.value)) })}/></label>
    <label>Width in inches<input aria-label="Exact layer width in inches" type="number" min={widthInches(5)} max={widthInches(95)} step="0.1" value={Number(widthInches(selected.width).toFixed(1))} onChange={e => { const inches = e.target.valueAsNumber; if (Number.isFinite(inches))
            edit(selected.id, { width: clamp(widthPercent(inches), 5, 95) }); }}/></label>
    <small>Estimated using a 16-inch shirt front, seam to seam, excluding sleeves and photo margins. A 10-inch design spans 62.5% of the front. Photo framing may vary.</small>
    <label>Rotation: {Math.round(selected.rotation)}°<input aria-label="Layer rotation" type="range" min="-180" max="180" value={selected.rotation} onChange={e => edit(selected.id, { rotation: Number(e.target.value) })}/></label>
    <div className="mockup-add-actions"><button type="button" onClick={() => { setLayers(old => [...old.filter(l => l.id !== selected.id), selected]); markDirty(); }}>Bring to front</button><button type="button" className="mockup-remove" onClick={() => { setLayers(old => old.filter(l => l.id !== selected.id)); setSelectedLayer(''); markDirty(); }}>Remove layer</button></div></>}
   </fieldset>
   <section className="card section mockup-preview"><div className="mockup-preview-heading"><h2>Artboards</h2><small>{product ? product.style + ' · ' + (color?.name || selectedColor) : 'Choose a garment to begin'}</small></div>
    {!product ? <div className="mockup-empty">Find a garment on the left, then choose the views you want to show.</div> : <div className={'mockup-artboards ' + (views.length <= 2 ? 'expanded-views' : '')}>{views.map(view => <section key={view} className={'mockup-board ' + (activeView === view ? 'active' : '')}><button type="button" className="mockup-board-title" aria-pressed={activeView === view} onClick={() => { setActiveView(view); setSelectedLayer(''); }}>{viewLabels[view] || view}{activeView === view ? ' · Editing' : ''}</button><div className="mockup-stage" onClick={() => { setActiveView(view); setSelectedLayer(''); }}>
    {!photos[view] || failedViews.includes(view) ? <p>This photo could not be loaded. Choose another view or color.</p> : <><img className="mockup-garment" src={photos[view]} alt={product.style + ' ' + (color?.name || selectedColor) + ' ' + (viewLabels[view] || view)} draggable={false} referrerPolicy="no-referrer" onError={() => setFailedViews(old => [...old, view])}/>
    {layers.filter(l => l.view === view).map(item => <div key={item.id} className={'mockup-artwork ' + (selectedLayer === item.id ? 'selected' : '')} style={{ left: item.x + '%', top: item.y + '%', width: item.width + '%', transform: 'translate(-50%,-50%) rotate(' + item.rotation + 'deg)' }} role="button" aria-label={(item.kind === 'text' ? 'Text: ' + item.text : 'Artwork: ' + item.name) + ' on ' + (viewLabels[view] || view)} tabIndex={0} onClick={e => { e.stopPropagation(); setSelectedLayer(item.id); setActiveView(view); }} onPointerDown={e => { if (!busy)
                        begin(e, item); }} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onKeyDown={e => { if (busy)
                        return; const d = e.shiftKey ? 5 : 1; const keys = { ArrowLeft: { x: clamp(item.x - d, 0, 100) }, ArrowRight: { x: clamp(item.x + d, 0, 100) }, ArrowUp: { y: clamp(item.y - d, 0, 100) }, ArrowDown: { y: clamp(item.y + d, 0, 100) } }; if (keys[e.key]) {
                        e.preventDefault();
                        edit(item.id, keys[e.key]);
                    } }}>
    {item.kind === 'image' ? <><img src={item.image} alt="" draggable={false}/></> : <span className="mockup-text" style={{ fontFamily: item.font, fontSize: item.fontSize + 'cqw', color: item.color, fontWeight: item.bold ? 700 : 400, fontStyle: item.italic ? 'italic' : 'normal' }}>{item.text}</span>}
    {selectedLayer === item.id && <><span className="mockup-width-label">{widthInches(item.width).toFixed(1)} in wide</span><span className="mockup-resize-handle" aria-hidden="true"/></>}</div>)}</>}
    </div></section>)}</div>}<p>Click a view to edit it. Drag artwork or text to move it; drag the corner to resize. Arrow keys move the selected layer (Shift for larger steps).</p>
   </section>
  </div>
  <PricingPanel />
  {activeGarmentType && <div className="garment-picker-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setActiveGarmentType(null); }}><section className="garment-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="garment-picker-title"><div className="garment-picker-heading"><div><div className="eyebrow">SELECT A GARMENT</div><h2 id="garment-picker-title">Choose a {activeGarmentType.label.toLowerCase()}</h2></div><button type="button" aria-label="Close garment selector" onClick={() => setActiveGarmentType(null)}>×</button></div><p className="garment-picker-recommendation">Recommended: <b>{activeGarmentType.description}</b></p><label>Search styles<input autoFocus aria-label="Find SanMar style" value={query} onChange={event => setQuery(event.target.value)} placeholder="Enter a style code, like NL3600"/></label>{searchError ? <p role="status" className="warn">{searchError}</p> : <div className="mockup-style-list" aria-label={`${activeGarmentType.label} styles`}>{styles.length ? styles.map(style => <button type="button" className="garment-style-option" key={style} disabled={busy} onClick={() => { setActiveGarmentType(null); void chooseStyle(style); }}><span className="garment-placeholder" aria-hidden="true">{activeGarmentType.label.slice(0, 1)}</span><span><strong>{style}</strong><small>Tap to open colors and flat garment views</small></span><span aria-hidden="true">›</span></button>) : <p>Loading styles…</p>}{total > styles.length && <small>Showing {styles.length} styles. Enter more of a style code to narrow the list.</small>}</div>}</section></div>}
 </div>;
}
