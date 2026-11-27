// A small, escaped Markdown subset for reading saved exchanges. Raw HTML is text.
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function inline(text) {
  const tokens = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\[\]\n]+)\]\(([^()\s]+)\)/g;
  const output = [];
  let previous = 0;
  for (const match of text.matchAll(tokens)) {
    output.push(escape(text.slice(previous, match.index)));
    if (match[1] !== undefined) output.push(`<code>${escape(match[1])}</code>`);
    else if (match[2] !== undefined) output.push(`<strong>${escape(match[2])}</strong>`);
    else if (match[3] !== undefined) output.push(`<em>${escape(match[3])}</em>`);
    else {
      const safe = /^(?:https?:\/\/[^\u0000-\u0020\u007f]+|#[^\u0000-\u0020\u007f]*)$/i.test(match[5]);
      output.push(safe ? `<a href="${escape(match[5])}">${escape(match[4])}</a>` : escape(match[4]));
    }
    previous = match.index + match[0].length;
  }
  output.push(escape(text.slice(previous)));
  return output.join('').replace(/\n/g, '<br>');
}

function cells(line) {
  let value = line.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
  const result = [];
  let cell = '', code = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === '\\' && value[index + 1] === '|') { cell += '|'; index += 1; }
    else if (char === '`') { code = !code; cell += char; }
    else if (char === '|' && !code) { result.push(cell.trim()); cell = ''; }
    else cell += char;
  }
  result.push(cell.trim());
  return result;
}

const fence = line => line?.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
const heading = line => line?.match(/^ {0,3}(#{1,6})[ \t]+(.+)$/);
const listItem = line => line?.match(/^ {0,3}(?:([-+*•])|(\d{1,9})[.)])[ \t]+(.+)$/);
const quote = line => /^ {0,3}>[ \t]?/.test(line ?? '');

export function readingText(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const output = [];
  let index = 0;
  const tableAt = at => {
    if (!lines[at]?.includes('|') || !lines[at + 1]?.includes('|')) return false;
    const labels = cells(lines[at]), separators = cells(lines[at + 1]);
    return labels.length > 1 && labels.length === separators.length && separators.every(cell => /^:?-{3,}:?$/.test(cell));
  };
  const startsBlock = at => fence(lines[at]) || heading(lines[at]) || listItem(lines[at]) || quote(lines[at]) || tableAt(at);

  while (index < lines.length) {
    if (!lines[index].trim()) { index += 1; continue; }
    const opening = fence(lines[index]);
    if (opening) {
      const content = [], marker = opening[1][0], width = opening[1].length;
      index += 1;
      while (index < lines.length) {
        const closing = lines[index].trim();
        if (closing.length >= width && [...closing].every(char => char === marker)) { index += 1; break; }
        content.push(lines[index]); index += 1;
      }
      output.push(`<pre><code>${escape(content.join('\n'))}</code></pre>`);
      continue;
    }
    if (tableAt(index)) {
      const labels = cells(lines[index]), items = [];
      index += 2;
      while (index < lines.length && lines[index].includes('|')) {
        const row = cells(lines[index]);
        if (row.length !== labels.length) break;
        items.push(`<section class="reading-table-item"><h4>${inline(row[0])}</h4><dl>${labels.slice(1).map((label, column) => `<div><dt>${inline(label)}</dt><dd>${inline(row[column + 1])}</dd></div>`).join('')}</dl></section>`);
        index += 1;
      }
      output.push(`<div class="reading-table">${items.join('')}</div>`);
      continue;
    }
    const title = heading(lines[index]);
    if (title) {
      const level = Math.min(6, title[1].length + 3);
      output.push(`<h${level}>${inline(title[2].replace(/[ \t]+#+[ \t]*$/, ''))}</h${level}>`);
      index += 1;
      continue;
    }
    if (quote(lines[index])) {
      const content = [];
      while (index < lines.length && quote(lines[index])) {
        content.push(lines[index].replace(/^ {0,3}>[ \t]?/, '')); index += 1;
      }
      output.push(`<blockquote><p>${inline(content.join('\n'))}</p></blockquote>`);
      continue;
    }
    const firstItem = listItem(lines[index]);
    if (firstItem) {
      const ordered = Boolean(firstItem[2]), tag = ordered ? 'ol' : 'ul', items = [];
      while (index < lines.length) {
        const item = listItem(lines[index]);
        if (!item || Boolean(item[2]) !== ordered) break;
        const content = [item[3]];
        index += 1;
        while (index < lines.length && lines[index].trim() && !startsBlock(index)) {
          content.push(lines[index].trim()); index += 1;
        }
        items.push(`<li>${inline(content.join('\n'))}</li>`);
      }
      const start = ordered && Number(firstItem[2]) !== 1 ? ` start="${Number(firstItem[2])}"` : '';
      output.push(`<${tag}${start}>${items.join('')}</${tag}>`);
      continue;
    }
    const paragraph = [lines[index]];
    index += 1;
    while (index < lines.length && lines[index].trim() && !startsBlock(index)) {
      paragraph.push(lines[index]); index += 1;
    }
    output.push(`<p>${inline(paragraph.join('\n'))}</p>`);
  }
  return output.join('');
}
