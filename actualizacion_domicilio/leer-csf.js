import { getDocument, GlobalWorkerOptions } from './pdfjs-5.6.205/pdf.min.js';

GlobalWorkerOptions.workerSrc = new URL('./pdfjs-5.6.205/pdf.worker.min.js', import.meta.url).href;

const regimes = new Map([
    ['601', /general de ley(?: de)? personas morales/],
    ['603', /personas morales con fines no lucrativos/],
    ['605', /sueldos y salarios/],
    ['606', /arrendamiento/],
    ['607', /enajenacion o adquisicion de bienes/],
    ['608', /demas ingresos/],
    ['609', /consolidacion/],
    ['610', /residentes en el extranjero sin establecimiento permanente/],
    ['611', /ingresos por dividendos/],
    ['612', /personas fisicas con actividades empresariales y profesionales/],
    ['614', /ingresos por intereses/],
    ['615', /ingresos por obtencion de premios/],
    ['616', /sin obligaciones fiscales/],
    ['620', /sociedades cooperativas de produccion/],
    ['621', /incorporacion fiscal/],
    ['622', /actividades agricolas,? ganaderas,? silvicolas y pesqueras/],
    ['623', /opcional para grupos de sociedades/],
    ['624', /coordinados/],
    ['625', /plataformas tecnologicas/],
    ['626', /simplificado de confianza/]
]);

function unique(values) {
    const distinct = [...new Set(values.filter(Boolean))];
    return distinct.length === 1 ? distinct[0] : '';
}

function normalizedLines(text) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
        .replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ');
}

function extractRegimes(text) {
    const normalized = normalizedLines(text);
    const heading = /^[ \t]*(?:regimenes(?:[ \t\n]+fiscales)?|(?:clave (?:del? )?)?regimen(?:[ \t\n]+fiscal)?)[ \t]*(?:[:\-][ \t]*([^\n]*)|[ \t]+(6\d{2}\b[^\n]*))?[ \t]*$/gm;
    const endOfSection = /^[ \t]*(?:obligaciones\b|actividades economicas\b|datos (?:de |del |fiscales\b)|sus datos personales\b|cadena original\b|sello digital\b|contacto\b|orientacion\b|marcasat\b|paginas?\b|rfc[ \t]*:|codigo postal[ \t]*:)/m;
    const tableHeading = /^[ \t]*(?:(?:clave|descripcion|regimen)[ \t]+)*(?:fecha (?:de )?(?:inicio|fin)|fecha alta|fecha baja)(?:[ \t]+fecha (?:de )?(?:inicio|fin|alta|baja))*[ \t]*$/gm;
    const date = /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g;
    const headings = [...normalized.matchAll(heading)];
    const candidates = new Set();
    let uncertain = false;

    function identify(row) {
        const clean = row.replace(/\s+/g, ' ').trim();
        if (!clean || /^[-–—\s]+$/.test(clean)) return;
        const codes = [...new Set([...clean.matchAll(/\b6\d{2}\b/g)].map(match => match[0]))];
        const names = [...regimes].map(([key, pattern]) => [key, clean.search(pattern)])
            .filter(([, position]) => position >= 0).sort((a, b) => a[1] - b[1]).map(([key]) => key);
        if (!codes.length && !names.length) {
            uncertain = true;
        } else {
            // Conflicting evidence is offered for manual selection, with no default.
            if (codes.length && names.length &&
                (codes.some(code => !names.includes(code)) || names.some(name => !codes.includes(name)))) {
                uncertain = true;
            }
            for (const code of [...codes, ...names]) candidates.add(code);
        }
    }

    for (const [index, match] of headings.entries()) {
        const start = match.index + match[0].length;
        let body = normalized.slice(start, headings[index + 1]?.index);
        const end = body.search(endOfSection);
        if (end >= 0) body = body.slice(0, end);
        body = [match[1] || match[2] || '', body].join('\n').replace(tableHeading, '');
        // Blanks between a start date and an end date do not represent another row.
        for (const row of body.split(date)) identify(row);
    }

    const regimenes = [...candidates];
    return {regimen: !uncertain && regimenes.length === 1 ? regimenes[0] : '', regimenes};
}

function contributorEmail(text) {
    const lines = text.normalize('NFC').replace(/\r\n?/g, '\n');
    const email = '[A-Z0-9.!#$%&\'*+/=?^_{}|~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+';
    const label = '(?:correo(?:\\s+electr[oó]nico)?|e[ -]?mail)';
    const owned = new RegExp('^[ \\t]*' + label +
        '\\s+(?:(?:registrado|fiscal)\\s+)?(?:del|de la persona)\\s+contribuyente[ \\t]*:[ \\t\\n]*(' +
        email + ')(?=$|[\\s;,])', 'gim');
    const contact = new RegExp('^[ \\t]*' + label +
        '(?:[ \\t]+(?:registrado|fiscal))?[ \\t]*:[ \\t\\n]*(' + email + ')(?=$|[\\s;,])', 'gim');
    const scope = /^[ \t]*(?:datos de identificaci[oó]n|datos (?:de contacto|de localizaci[oó]n|del domicilio))\s+(?:del|de la persona)\s+contribuyente[ \t]*:?[ \t]*$/gim;
    const end = /^[ \t]*(?:actividades econ[oó]micas|reg[ií]menes|obligaciones|cadena original|sello digital|datos de (?:la autoridad|contacto)|sus datos personales|contacto|orientaci[oó]n|marcasat|servicio de administraci[oó]n tributaria)\b/im;
    const found = [...lines.matchAll(owned)].map(match => match[1]);
    const scopes = [...lines.matchAll(scope)];
    for (const [index, match] of scopes.entries()) {
        let block = lines.slice(match.index + match[0].length, scopes[index + 1]?.index);
        const stop = block.search(end);
        if (stop >= 0) block = block.slice(0, stop);
        found.push(...[...block.matchAll(contact)].map(item => item[1]));
    }
    const valid = found.map(value => value.toLowerCase()).filter(value => value.length <= 254 &&
        !/(?:@|\.)(?:sat\.gob\.mx|sat\.mx)$/i.test(value));
    return unique(valid);
}

function personalName(text) {
    const labels = /(?:^|[ \t])(?:(nombre\s*\(s\)|nombres?)|(primer apellido|apellido paterno)|(segundo apellido|apellido materno))[ \t]*:[ \t]*/gim;
    const fields = [[], [], []];
    for (const match of text.matchAll(labels)) {
        const line = text.slice(match.index + match[0].length).match(/^[^\n]*/)[0];
        const value = line.split(/(?:^|[ \t]+)(?:primer apellido|segundo apellido|apellido paterno|apellido materno|CURP|RFC|fecha de inicio de operaciones|estatus en el padr[oó]n|nombre comercial|c[oó]digo postal)[ \t]*:/i, 1)[0].trim();
        fields[match[1] ? 0 : match[2] ? 1 : 2].push(value);
    }
    const [given, first, second] = fields.map(unique);
    if (!given || !first || (fields[2].some(Boolean) && !second)) return '';
    const fullName = [given, first, second].filter(Boolean).join(' ');
    return fullName.length <= 200 && !fullName.includes(':') ? fullName : '';
}

export function extractFiscalFields(text) {
    const rfc = unique([...text.matchAll(/\bRFC[ \t]*:[ \t]*(?:\n[ \t]*)?([A-Z&Ñ]{3,4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{3})\b/gi)].map(match => match[1].toUpperCase()));
    const nameLabel = /(?:denominaci[oó]n\s*(?:\/|o)\s*)?raz[oó]n social\s*:[ \t]*(?:\n[ \t]*)?/gi;
    const nextField = /(?:r[eé]gimen\s+capital|nombre\s+comercial|fecha\s+(?:de\s+)?inicio(?:\s+de\s+operaciones)?|estatus|c[oó]digo\s+postal|RFC)\s*:/i;
    const legalNames = [...text.matchAll(nameLabel)].map(match => {
        const rest = text.slice(match.index + match[0].length);
        const end = rest.search(nextField);
        const firstLine = rest.split('\n', 1)[0];
        // Join wrapped names only when the next labeled field bounds the value.
        return (end >= 0 && end <= 205 ? rest.slice(0, end) : firstLine).replace(/\s+/g, ' ').trim();
    }).filter(value => value.length <= 200 && !/:/.test(value));
    // Una CSF también contiene la cédula en su encabezado.
    const title = normalizedLines(text).replace(/\s+/g, ' ');
    const tipo = /\bconstancia de situacion fiscal\b/.test(title) ? 'CSF'
        : /\bcedula de identificacion fiscal\b/.test(title) ? 'CIF' : '';
    return {
        tipo, rfc,
        nombre: rfc.length === 13 ? personalName(text) : unique(legalNames),
        ...extractRegimes(text),
        correo: contributorEmail(text),
        cp: unique([...text.matchAll(/\bc[oó]digo postal(?: fiscal)?[ \t]*:[ \t]*(?:\n[ \t]*)?(\d{5})\b/gi)].map(match => match[1]))
    };
}

function pageLines(items) {
    const sorted = items.filter(item => item.str?.trim()).sort((a, b) => b.transform[5] - a.transform[5]);
    const lines = [];
    for (const item of sorted) {
        const last = lines.at(-1);
        if (last && Math.abs(last[0].transform[5] - item.transform[5]) <= 2) last.push(item);
        else lines.push([item]);
    }
    return lines.map(line => line.sort((a, b) => a.transform[4] - b.transform[4])
        .map(item => item.str.trim()).join(' ')).join('\n');
}

// Igual que en CotizadorSeguros, se procesa en el navegador, sin enviar el documento.
function identify(text) {
    const fields = extractFiscalFields(text);
    if (!fields.tipo) return null;
    const plain = text.toUpperCase().replace(/\s+/g, ' ');
    const ids = [...new Set(plain.match(/\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b/g) || [])];
    if (ids.length > 1) throw Error('multiple');
    if (!fields.rfc && ids.length === 1) fields.rfc = ids[0];
    return fields;
}

async function recognize(images, signal) {
    const {default:tesseract} = await import('/accesos/ocr/tesseract.esm.min.js');
    const root = new URL('/accesos/ocr/', location.origin);
    signal.throwIfAborted();
    const worker = await tesseract.createWorker('spa', tesseract.OEM.LSTM_ONLY, {
        workerPath: new URL('worker.min.js', root).href, workerBlobURL: false,
        corePath: root.href.slice(0,-1), langPath: root.href.slice(0,-1), errorHandler:()=>{}
    });
    const stop = () => worker.terminate();
    signal.addEventListener('abort',stop,{once:true});
    try {
        signal.throwIfAborted();
        await worker.setParameters({tessedit_pageseg_mode:tesseract.PSM.SPARSE_TEXT});
        const pages = [];
        for await (const image of images) {
            signal.throwIfAborted();
            pages.push((await worker.recognize(image)).data.text);
        }
        return {...identify(pages.join('\n')),ocr:true};
    } finally {
        signal.removeEventListener('abort',stop);
        stop();
    }
}
async function* scannedPages(pdf,signal) {
    for(let index=1;index<=Math.min(3,pdf.numPages);index++){
        signal.throwIfAborted();
        const page=await pdf.getPage(index);
        const {width,height}=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:2200/Math.max(width,height)});
        const canvas=document.createElement('canvas');
        canvas.width=viewport.width;
        canvas.height=viewport.height;
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        yield canvas;
    }
}
export async function readFiscalFields(file,signal) {
    if (file.size>10*1024*1024 || !file.size) throw Error('size');
    if (['image/jpeg','image/png'].includes(file.type)) return recognize([file],signal);
    if(file.type!=='application/pdf' && !/\.pdf$/i.test(file.name))throw Error('type');
    const task=getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWasm:false,useWorkerFetch:false});
    const stop=()=>task.destroy();
    signal.addEventListener('abort',stop,{once:true});
    try {
        signal.throwIfAborted();
        const pdf=await task.promise;
        const pages=[];
        for(let index=1;index<=Math.min(pdf.numPages,10);index++){
            signal.throwIfAborted();
            const page=await pdf.getPage(index);
            pages.push(pageLines((await page.getTextContent()).items));
        }
        const text=pages.join('\n');
        const fields=identify(text);
        if(fields?.rfc)return fields;
        if(!text.trim() || fields || text.trim().length<60)return await recognize(scannedPages(pdf,signal),signal);
        return fields;
    } finally {
        signal.removeEventListener('abort',stop);
        await task.destroy();
    }
}
