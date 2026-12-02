import {cleanText} from './ir-glossary-engine.mjs';
import {unzipSync} from './vendor/fflate-0.8.3/unzip.mjs';

const PDF_ASSETS = new URL('./vendor/pdfjs-6.5.438/', import.meta.url);
const FILE_LIMIT = 50 * 1024 * 1024;
const PAGE_LIMIT = 120;
const TEXT_LIMIT = 500000;
const SLIDE_PART = /^ppt\/slides\/slide[0-9]+\.xml$/;
const REQUIRED_PARTS = new Set(['ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels']);

export async function readDeck(file) {
  if (!file?.size || file.size > FILE_LIMIT) throw new Error('fileSize');
  const extension = file.name.split('.').at(-1).toLowerCase();
  if (!['pdf', 'pptx'].includes(extension)) throw new Error('format');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pages = extension === 'pdf' ? await readPdf(bytes) : readPowerPoint(bytes);
  const total = pages.reduce((sum, page) => sum + page.blocks.reduce((chars, block) => chars + block.text.length, 0), 0);
  if (total > TEXT_LIMIT) throw new Error('textLimit');
  if (total < 10) throw new Error('noText');
  return pages;
}

let resources;
class PdfResources {
  async fetch({kind, filename}) {
    if (!['cMapUrl', 'standardFontDataUrl'].includes(kind) || !/^[a-z0-9._-]+$/i.test(filename)) {
      throw new Error('PDF resource unavailable');
    }
    resources ??= fetch(new URL('text-resources.zip', PDF_ASSETS)).then(async response => {
      if (!response.ok) throw new Error('PDF resource unavailable');
      return unzipSync(new Uint8Array(await response.arrayBuffer()));
    }).catch(error => {
      resources = undefined;
      throw error;
    });
    const data = (await resources)[filename];
    if (!data) throw new Error('PDF resource unavailable');
    return data.slice();
  }
}

async function readPdf(bytes) {
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-')) throw new Error('format');
  const pdfjs = await import(new URL('pdf.min.mjs', PDF_ASSETS));
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', PDF_ASSETS).href;
  const task = pdfjs.getDocument({
    data: bytes, enableXfa: false, isEvalSupported: false, useSystemFonts: false, useWasm: false,
    cMapPacked: true, BinaryDataFactory: PdfResources, useWorkerFetch: false, verbosity: 0
  });
  let locked = false;
  task.onPassword = () => {
    locked = true;
    task.destroy().catch(() => {});
  };
  try {
    const pdf = await task.promise;
    const permissions = await pdf.getPermissions();
    if (permissions && !permissions.has(pdfjs.PermissionFlag.COPY)) throw new Error('locked');
    if (pdf.numPages > PAGE_LIMIT) throw new Error('pageLimit');
    const pages = [];
    let runningLength = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const view = page.getViewport({scale: 1});
      const {items} = await page.getTextContent();
      runningLength += items.reduce((sum, item) => sum + (item.str?.length ?? 0), 0);
      if (runningLength > TEXT_LIMIT) throw new Error('textLimit');
      pages.push({page: pageNumber, blocks: pdfBlocks(items, view, pdfjs.Util.transform)});
      page.cleanup();
    }
    return pages;
  } catch (error) {
    if (locked || error.name === 'PasswordException') throw new Error('locked');
    throw error;
  } finally {
    await task.destroy().catch(() => {});
  }
}

export function pdfBlocks(items, viewport, transform) {
  const spans = items.flatMap(item => {
    if (!item.str?.trim()) return [];
    const matrix = transform(viewport.transform, item.transform);
    const size = Math.hypot(matrix[2], matrix[3]);
    if (!size || Math.abs(matrix[1]) > Math.abs(matrix[0]) * 0.45) return [];
    return [{text: item.str, x: matrix[4], y: matrix[5], size, width: item.width}];
  }).sort((a, b) => a.y - b.y || a.x - b.x);
  if (spans.length > 9000) throw new Error('textLimit');

  const lines = [];
  for (const span of spans) {
    const line = lines.at(-1);
    if (!line || Math.abs(span.y - line.y) > Math.max(1.6, Math.min(line.size, span.size) * 0.19)) {
      lines.push({y: span.y, size: span.size, spans: [span]});
    } else {
      line.spans.push(span);
    }
  }
  return lines.flatMap(line => {
    const chunks = [];
    for (const span of line.spans.sort((a, b) => a.x - b.x)) {
      const previous = chunks.at(-1);
      const gap = previous ? span.x - previous.end : Infinity;
      if (gap > Math.max(4.5, span.size * 0.55) || gap < -span.size * 0.8) {
        chunks.push({x: span.x, end: span.x + span.width, text: span.text});
      } else {
        if (gap > span.size * 0.17 && !/[\s]$/.test(previous.text) && !/^\s/.test(span.text)) previous.text += ' ';
        previous.text += span.text;
        previous.end = Math.max(previous.end, span.x + span.width);
      }
    }
    return chunks.map(chunk => ({
      text: cleanText(chunk.text), x: chunk.x / viewport.width, y: line.y / viewport.height,
      width: (chunk.end - chunk.x) / viewport.width
    }));
  });
}

function zipParts(bytes) {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('format');
  let total = 0, slides = 0;
  const parts = unzipSync(bytes, {filter(info) {
    const isSlide = SLIDE_PART.test(info.name);
    if (!isSlide && !REQUIRED_PARTS.has(info.name)) return false;
    if (isSlide && ++slides > PAGE_LIMIT) throw new Error('pageLimit');
    total += info.originalSize;
    if (info.originalSize > 8 * 1024 * 1024 || total > 40 * 1024 * 1024) throw new Error('textLimit');
    return true;
  }});
  if (!slides || [...REQUIRED_PARTS].some(part => !parts[part])) throw new Error('format');
  return parts;
}

const children = (element, name) => Array.from(element?.children ?? []).filter(child => child.localName === name);
const child = (element, name) => children(element, name)[0];
const descendant = (element, name) => element?.getElementsByTagNameNS('*', name)[0];
const attribute = (element, name, fallback = 0) => Number(element?.getAttribute(name) || fallback);

function xmlData(data, type) {
  if (!data) throw new Error('unreadable');
  const text = new TextDecoder('utf-8', {fatal: true}).decode(data);
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('unreadable');
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.documentElement.localName !== type || xml.getElementsByTagName('parsererror').length) throw new Error('unreadable');
  return xml.documentElement;
}

function paragraphText(paragraph) {
  return cleanText(Array.from(paragraph.children).map(element =>
    element.localName === 'br' ? ' ' : (child(element, 't')?.textContent ?? '')
  ).join(''));
}

function position(transform) {
  const off = child(transform, 'off'), ext = child(transform, 'ext');
  if (!off || !ext) return null;
  return {x: attribute(off, 'x'), y: attribute(off, 'y'), w: attribute(ext, 'cx'), h: attribute(ext, 'cy')};
}

function shapeBlocks(element, inherited, dimensions) {
  const blocks = [];
  const push = (text, box, baseline = 0, width = 0) => {
    if (!text) return;
    blocks.push({
      text, x: box ? (inherited.x + box.x * inherited.sx) / dimensions.w : null,
      y: box ? (inherited.y + (box.y + baseline) * inherited.sy) / dimensions.h : null,
      width: width * inherited.sx / dimensions.w
    });
  };
  if (element.localName === 'grpSp') {
    const transform = child(child(element, 'grpSpPr'), 'xfrm');
    const outer = position(transform);
    const innerOffset = child(transform, 'chOff'), innerExtent = child(transform, 'chExt');
    const w = attribute(innerExtent, 'cx'), h = attribute(innerExtent, 'cy');
    if (!outer || !w || !h) return blocks;
    const sx = inherited.sx * outer.w / w, sy = inherited.sy * outer.h / h;
    const group = {
      sx, sy,
      x: inherited.x + outer.x * inherited.sx - attribute(innerOffset, 'x') * sx,
      y: inherited.y + outer.y * inherited.sy - attribute(innerOffset, 'y') * sy
    };
    return Array.from(element.children).flatMap(nested => shapeBlocks(nested, group, dimensions));
  }
  if (element.localName === 'sp') {
    const box = position(child(child(element, 'spPr'), 'xfrm'));
    const paragraphs = children(child(element, 'txBody'), 'p');
    paragraphs.forEach((paragraph, index) => {
      const fontSize = attribute(descendant(paragraph, 'rPr'), 'sz', 1600) * 127;
      push(paragraphText(paragraph), box, Math.min(box?.h ?? 0, fontSize * (0.8 + index * 1.23)), box?.w);
    });
  } else if (element.localName === 'graphicFrame') {
    const frame = position(child(element, 'xfrm'));
    const table = descendant(element, 'tbl');
    if (!table) return blocks;
    const widths = children(child(table, 'tblGrid'), 'gridCol').map(column => attribute(column, 'w'));
    let y = frame?.y ?? 0;
    for (const row of children(table, 'tr')) {
      const height = attribute(row, 'h');
      let x = frame?.x ?? 0;
      children(row, 'tc').forEach((cell, column) => {
        const width = widths[column] ?? 0;
        const text = children(child(cell, 'txBody'), 'p').map(paragraphText).filter(Boolean).join(' ');
        if (cell.getAttribute('hMerge') !== '1' && cell.getAttribute('vMerge') !== '1') {
          push(text, frame ? {x, y, w: width, h: height} : null, height * 0.63, width);
        }
        x += width;
      });
      y += height;
    }
  }
  return blocks;
}

export function readPowerPoint(bytes) {
  const parts = zipParts(bytes);
  const presentation = xmlData(parts['ppt/presentation.xml'], 'presentation');
  const relationships = xmlData(parts['ppt/_rels/presentation.xml.rels'], 'Relationships');
  const slidePaths = new Map(children(relationships, 'Relationship')
    .filter(link => link.getAttribute('Type')?.endsWith('/slide') && link.getAttribute('TargetMode') !== 'External')
    .map(link => {
      const target = link.getAttribute('Target');
      return [link.getAttribute('Id'), target.startsWith('/') ? target.slice(1) : 'ppt/' + target];
    }));
  const size = child(presentation, 'sldSz');
  const dimensions = {w: attribute(size, 'cx', 9144000), h: attribute(size, 'cy', 6858000)};
  if (!(dimensions.w > 0 && dimensions.h > 0)) throw new Error('unreadable');
  const list = children(child(presentation, 'sldIdLst'), 'sldId');
  if (!list.length || list.length > PAGE_LIMIT) throw new Error('pageLimit');
  return list.map((slide, index) => {
    const relation = Array.from(slide.attributes).find(attr => attr.localName === 'id' && attr.namespaceURI);
    const path = slidePaths.get(relation?.value);
    if (!path || !SLIDE_PART.test(path)) throw new Error('unreadable');
    const content = xmlData(parts[path], 'sld');
    const tree = child(child(content, 'cSld'), 'spTree');
    const blocks = Array.from(tree?.children ?? []).flatMap(element =>
      shapeBlocks(element, {x: 0, y: 0, sx: 1, sy: 1}, dimensions)
    );
    if (blocks.length > 9000) throw new Error('textLimit');
    return {page: index + 1, blocks};
  });
}
