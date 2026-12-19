/** Markdown 分块与字数 / 阅读时间（editor-core 重新导出）。单独成文件，浏览器首屏的预览页只带这一小块。 */

/** 把 Markdown 切成块的原文（空行分隔；``` 围栏与 ::: 容器内的空行不算分隔） */
export function splitChunks(md: string): string[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const chunks: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length) chunks.push(cur.join('\n'));
    cur = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = /^(```|~~~)/.exec(line);
    if (fence) {
      flush();
      // 围栏：一直读到同样的结束标记（没有结束标记就读到文末）
      cur.push(line);
      for (i++; i < lines.length; i++) {
        cur.push(lines[i]!);
        if (lines[i]!.startsWith(fence[1]!) && lines[i]!.trim() === fence[1]) break;
      }
      flush();
      continue;
    }
    if (/^:::\S/.test(line) && !cur.length) {
      // 容器块（:::tip / :::quote / :::compare …）：读到单独一行 ::: 为止，支持嵌套
      let depth = 0;
      for (; i < lines.length; i++) {
        const l = lines[i]!;
        cur.push(l);
        if (/^:::\S/.test(l)) depth++;
        else if (l.trim() === ':::') {
          depth--;
          if (depth === 0) break;
        }
      }
      flush();
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    cur.push(line);
  }
  flush();
  return chunks;
}

// ---------------------------------------------------------------- 字数与阅读时间
export function textStats(md: string): { chars: number; minutes: number; blocks: number } {
  const plain = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^:::.*$/gm, ' ')
    .replace(/[#>*_`~|-]/g, ' ');
  const cjk = (plain.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length;
  const words = (plain.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)?/g) ?? []).length;
  const chars = cjk + words;
  return { chars, minutes: chars ? Math.max(1, Math.ceil(chars / 400)) : 0, blocks: splitChunks(md).length };
}
