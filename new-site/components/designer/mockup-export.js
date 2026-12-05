import { garmentViews, viewLabels } from '../../lib/designer/mockup-model.mjs';
async function loadImage(source) {
    const url = source.startsWith('data:image/') ? source : '/api/designer/image?' + new URLSearchParams({ url: source });
    const response = await fetch(url);
    if (!response.ok)
        throw Error('A garment photo could not be loaded. Try another view or export again.');
    return createImageBitmap(await response.blob());
}
function textLines(ctx, text, width) {
    const lines = [];
    for (const paragraph of text.split('\n')) {
        if (!paragraph) {
            lines.push('');
            continue;
        }
        let line = '';
        for (const word of paragraph.split(/(\s+)/)) {
            if (line && ctx.measureText(line + word).width > width) {
                lines.push(line.trimEnd());
                line = '';
            }
            for (const char of word) {
                if (line && ctx.measureText(line + char).width > width) {
                    lines.push(line);
                    line = '';
                }
                line += char;
            }
        }
        lines.push(line.trimEnd());
    }
    return lines;
}
export async function exportMockup(documentData) {
    await document.fonts.ready;
    const boardWidth = 1200, boardHeight = 1600, gap = 40, header = 190, labelHeight = 60;
    const count = documentData.views.length, columns = Math.min(2, count), rows = Math.ceil(count / columns);
    if (!count)
        throw Error('Select at least one garment view to export.');
    const canvas = document.createElement('canvas');
    canvas.width = gap + (boardWidth + gap) * columns;
    canvas.height = header + gap + (boardHeight + labelHeight + gap) * rows;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw Error('PNG export is unavailable in this browser.');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 42px "Segoe UI"';
    ctx.fillText(documentData.person || 'Garment mockup', gap, 62, canvas.width - gap * 2);
    const color = documentData.product.colors.find(c => c.code === documentData.color);
    ctx.font = '28px "Segoe UI"';
    ctx.fillText(documentData.product.style + ' · ' + (color?.name || documentData.color), gap, 110, canvas.width - gap * 2);
    const quantity = Math.max(1, Number(documentData.quantity) || 1);
    const estimate = documentData.estimate;
    ctx.font = 'bold 24px "Segoe UI"';
    ctx.fillStyle = '#15803d';
    const quoteText = estimate
        ? `Quantity: ${quantity} · Decoration estimate: $${(estimate.totalCents / 100).toFixed(2)} total ($${(estimate.unitCents / 100).toFixed(2)} each)`
        : `Quantity: ${quantity} · Decoration estimate: contact us`;
    ctx.fillText(quoteText, gap, 158, canvas.width - gap * 2);
    const photos = garmentViews(documentData.product, documentData.color);
    for (let i = 0; i < count; i++) {
        const view = documentData.views[i], left = gap + (i % columns) * (boardWidth + gap), top = header + gap + Math.floor(i / columns) * (boardHeight + labelHeight + gap);
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 30px "Segoe UI"';
        ctx.fillText(viewLabels[view] || view, left, top + 36);
        ctx.save();
        ctx.translate(left, top + labelHeight);
        ctx.beginPath();
        ctx.rect(0, 0, boardWidth, boardHeight);
        ctx.clip();
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, boardWidth, boardHeight);
        if (!photos[view])
            throw Error('A selected view has no garment photo.');
        const garment = await loadImage(photos[view]);
        try {
            const scale = Math.min(boardWidth / garment.width, boardHeight / garment.height);
            const w = garment.width * scale, h = garment.height * scale;
            ctx.drawImage(garment, (boardWidth - w) / 2, (boardHeight - h) / 2, w, h);
        }
        finally {
            garment.close();
        }
        for (const layer of documentData.layers.filter(l => l.view === view)) {
            ctx.save();
            ctx.translate(layer.x / 100 * boardWidth, layer.y / 100 * boardHeight);
            ctx.rotate(layer.rotation * Math.PI / 180);
            const width = layer.width / 100 * boardWidth;
            if (layer.kind === 'image') {
                const image = await loadImage(layer.image);
                try {
                    const height = image.height / image.width * width;
                    ctx.drawImage(image, -width / 2, -height / 2, width, height);
                }
                finally {
                    image.close();
                }
            }
            else {
                const size = layer.fontSize / 100 * boardWidth;
                ctx.font = `${layer.italic ? 'italic ' : ''}${layer.bold ? 'bold ' : ''}${size}px "${layer.font}"`;
                ctx.fillStyle = layer.color;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const lines = textLines(ctx, layer.text, width), height = size * 1.15;
                lines.forEach((line, index) => ctx.fillText(line, 0, (index - (lines.length - 1) / 2) * height));
            }
            ctx.restore();
        }
        ctx.restore();
    }
    const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('Could not create the PNG.')), 'image/png'));
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = (documentData.person || 'Mockup').replace(/[^a-zA-Z0-9 _-]/g, '').trim() + '-' + documentData.product.style + '-mockup.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
}
