import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { NextResponse } from 'next/server';
import { designerFirestore } from './firestore.mjs';
const namespace = 'http://webservice.integration.sanmar.com/';
const parser = new XMLParser({ removeNSPrefix: true, parseTagValue: false, processEntities: false });
const escapeXml = (value) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const field = (tag, value) => `<${tag}>${escapeXml(String(value))}</${tag}>`;
const fields = (values) => Object.entries(values).map(([tag, value]) => field(tag, value)).join('');
const list = (value) => value === undefined ? [] : Array.isArray(value) ? value : [value];
const error = (message, status) => NextResponse.json({ error: message }, { status });
function credentials(test = false) {
    const prefix = test ? 'SANMAR_EDEV_' : 'SANMAR_';
    const number = process.env[prefix + 'CUSTOMER_NUMBER'];
    const username = process.env[prefix + 'USERNAME'];
    const password = process.env[prefix + 'PASSWORD'];
    return number && username && password ? [number, username, password] : undefined;
}
function login([number, username, password]) {
    return `<arg1>${fields({ sanMarCustomerNumber: number, sanMarUserName: username, sanMarUserPassword: password })}</arg1>`;
}
async function soapXml(path, operation, args, test = false, ns = namespace, extra = '', timeout = 12000) {
    const host = test ? 'edev-ws.sanmar.com' : 'ws.sanmar.com';
    const response = await fetch(`https://${host}:8080/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '""' },
        body: `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" xmlns:m="${ns}" ${extra}><s:Header/><s:Body><m:${operation}>${args}</m:${operation}></s:Body></s:Envelope>`,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
    });
    const xml = await response.text();
    if (!response.ok || /<!DOCTYPE|<!ENTITY/i.test(xml))
        throw new Error('Invalid SanMar response');
    return xml;
}
async function soap(port, operation, args, test = false, ns = namespace, timeout = 12000) {
    const xml = await soapXml('SanMarWebService/' + port, operation, args, test, ns, '', timeout);
    if (XMLValidator.validate(xml) !== true)
        throw new Error('Invalid SanMar response');
    const result = parser.parse(xml)?.Envelope?.Body?.[operation + 'Response']?.return;
    if (/file will be available/i.test(result?.message || ''))
        throw new Error('SanMar exported this brand/category to its SanMarPI folder instead of returning products. This SFTP account has no SanMarPI access; SanMar must enable access to that export folder.');
    if ((result?.errorOccurred ?? result?.errorOccured) !== 'false')
        throw new Error(String(result?.message || 'SanMar rejected the request'));
    return result;
}
let styleIndex;
let loadingIndex;
const products = new Map();
async function sellableStyles(auth) {
    if (styleIndex && styleIndex.expires > Date.now())
        return styleIndex.styles;
    loadingIndex ??= (async () => {
        try {
            const saved = await designerFirestore().collection('supplierIndexes').doc('sanmar').get();
            if (saved.exists && saved.get('expires') > Date.now()) {
                styleIndex = { styles: saved.get('styles'), expires: saved.get('expires') };
                return styleIndex.styles;
            }
        }
        catch { }
        const ns = 'http://www.promostandards.org/WSDL/ProductDataService/2.0.0/';
        const args = fields({ 'o:wsVersion': '2.0.0', 'o:id': auth[1], 'o:password': auth[2], 'o:isSellable': 'true' });
        const xml = await soapXml('promostandards/ProductDataServiceBindingV2', 'GetProductSellableRequest', args, false, ns, `xmlns:o="${ns}SharedObjects/"`, 45000);
        const styles = [...new Set(Array.from(xml.matchAll(/<(?:[\w.-]+:)?productId>([A-Za-z0-9._-]+)<\//g), match => match[1]))]
            .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
        if (!styles.length)
            throw new Error('No sellable styles returned');
        styleIndex = { styles, expires: Date.now() + 86400000 };
        await designerFirestore().collection('supplierIndexes').doc('sanmar').set(styleIndex).catch(() => { });
        return styles;
    })().finally(() => { loadingIndex = undefined; });
    return loadingIndex;
}
function imageUrl(value) {
    if (typeof value !== 'string')
        return '';
    try {
        const url = new URL(value.trim());
        if (!['http:', 'https:'].includes(url.protocol) || !/(^|\.)sanmar\.com$/i.test(url.hostname))
            return '';
        url.protocol = 'https:';
        return url.href;
    }
    catch {
        return '';
    }
}
async function productInfo(style, auth) {
    const cached = products.get(style);
    if (cached && cached.expires > Date.now())
        return cached.data;
    const result = await soap('SanMarProductInfoServicePort', 'getProductInfoByStyleColorSize', `<arg0>${field('style', style)}</arg0>${login(auth)}`, false, 'http://impl.webservice.integration.sanmar.com/');
    const colors = new Map();
    const rows = list(result.listResponse);
    const first = rows.find(row => row.productBasicInfo)?.productBasicInfo;
    if (!first)
        return null;
    for (const { productBasicInfo: info, productImageInfo: photo } of rows) {
        if (!info?.catalogColor || !info.size || /discontinued/i.test(info.productStatus ?? ''))
            continue;
        // Prefer the full-resolution product image; SanMar's thumbnail is visibly soft in catalog cards.
        const image = [photo?.colorProductImage, photo?.productImage, photo?.colorProductImageThumbnail].map(imageUrl).find(Boolean) || '';
        const color = colors.get(info.catalogColor) ?? { code: info.catalogColor, name: info.color || info.catalogColor, image, sizes: [] };
        if (!color.image)
            color.image = image;
        const views = {};
        for (const [view, fieldName] of Object.entries({ front: 'frontModel', back: 'backModel', side: 'sideModel', frontFlat: 'frontFlat', backFlat: 'backFlat', sideFlat: 'sideFlat' })) {
            const url = imageUrl(photo?.[fieldName]);
            if (url)
                views[view] = url;
        }
        if (!views.front && image)
            views.front = image;
        color.views = { ...color.views, ...views };
        if (!color.sizes.includes(info.size))
            color.sizes.push(info.size);
        colors.set(color.code, color);
    }
    const clean = (value) => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    const data = { style, title: clean(first.productTitle || style), brand: clean(first.brandName || ''),
        description: clean(first.productDescription || ''), category: clean(first.category || ''),
        colors: [...colors.values()].sort((a, b) => a.name.localeCompare(b.name)),
        image: [...colors.values()].find(color => color.image)?.image || '' };
    if (products.size >= 500)
        products.delete(products.keys().next().value);
    products.set(style, { data, expires: Date.now() + 86400000 });
    return data;
}
export async function catalogResponse(request) {
    const auth = credentials();
    if (!auth)
        return error('Garment search is temporarily unavailable.', 503);
    const params = new URL(request.url).searchParams, style = params.get('style')?.trim().toUpperCase(), query = (params.get('q') || '').trim().toUpperCase();
    if ((style && !/^[A-Z0-9._-]{1,60}$/.test(style)) || query.length > 60)
        return error('Enter a valid style code.', 400);
    try {
        if (style) {
            const product = await productInfo(style, auth);
            return product ? Response.json(product) : error('No garment found for this style.', 404);
        }
        const styles = await sellableStyles(auth), matches = styles.filter(code => code.toUpperCase().startsWith(query));
        const limit = Math.max(1, Math.min(24, Math.trunc(Number(params.get('limit'))) || 12));
        return Response.json({ styles: matches.slice(0, limit), total: matches.length });
    }
    catch {
        return error('Garment search is unavailable. Please try again.', 502);
    }
}
