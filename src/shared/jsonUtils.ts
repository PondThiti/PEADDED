export function stripJsonComments(raw: string): string {
  let out = '';
  let inStr = false;
  let escaped = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inStr) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inStr = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) {
        if (raw[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }
  return out;
}

export function removeTrailingCommas(jsonText: string): string {
  return jsonText.replace(/,\s*([}\]])/g, '$1');
}

/**
 * Lightweight tokenizer that detects duplicate object keys at the same nesting level
 * (Bedrock silently overwrites or logs warnings when duplicate keys appear in UI JSON).
 */
export function findDuplicateJsonKeys(raw: string): Array<{ key: string; line: number }> {
  const cleaned = stripJsonComments(raw);
  const duplicates: Array<{ key: string; line: number }> = [];
  const stack: Array<{ type: 'obj' | 'arr'; keys: Set<string>; expectingKey: boolean }> = [];
  let i = 0;
  let line = 1;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }

    if (ch === '{') {
      stack.push({ type: 'obj', keys: new Set<string>(), expectingKey: true });
      i++;
      continue;
    }
    if (ch === '[') {
      stack.push({ type: 'arr', keys: new Set<string>(), expectingKey: false });
      i++;
      continue;
    }
    if (ch === '}' || ch === ']') {
      stack.pop();
      i++;
      continue;
    }
    if (ch === ',') {
      const top = stack[stack.length - 1];
      if (top && top.type === 'obj') top.expectingKey = true;
      i++;
      continue;
    }
    if (ch === ':') {
      const top = stack[stack.length - 1];
      if (top && top.type === 'obj') top.expectingKey = false;
      i++;
      continue;
    }
    if (ch === '"') {
      const startLine = line;
      i++;
      let str = '';
      let esc = false;
      while (i < cleaned.length) {
        const c = cleaned[i];
        if (c === '\n') line++;
        if (esc) {
          str += c;
          esc = false;
        } else if (c === '\\') {
          esc = true;
        } else if (c === '"') {
          i++;
          break;
        } else {
          str += c;
        }
        i++;
      }
      const top = stack[stack.length - 1];
      if (top && top.type === 'obj' && top.expectingKey) {
        // Peek ahead for ':'
        let j = i;
        while (j < cleaned.length && /\s/.test(cleaned[j])) j++;
        if (cleaned[j] === ':') {
          if (top.keys.has(str)) {
            duplicates.push({ key: str, line: startLine });
          } else {
            top.keys.add(str);
          }
          top.expectingKey = false;
        }
      }
      continue;
    }
    i++;
  }

  return duplicates;
}
