/** يقتطع من نص CSS كتلة الرموز لمحدِّدٍ ما: `<selector> { … }` مع احترام تداخل الأقواس.
    والمحدِّد قد يُعطى بصيغٍ بديلة: منذ السجلّ v2.21.0 تُفتح كتلة الفاتح بـ`:root,\n.naf-light {`.

    لماذا «كتلة الرموز» لا «أول تطابق»: في naf-theme.css يتكرر `:root {` و`.dark {` —
    الأول يحمل الرموز، والثاني متأخراً لا يحمل إلا `color-scheme`. أخذ أول تطابق
    (أو أقدمه) يلتقط إحداهما بحسب ترتيب الملف، ويخرج naf-public.css بلا ألوان.
    فتُعدّ كل المطابقات ويؤخذ أول ما يعرّف `--background`. */
const TOKEN_MARKER = '--background:';

function readBlock(css, start) {
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i + 1);
    }
  }
  throw new Error('كتلة غير مغلقة في naf-theme.css');
}

export function extractBlock(css, selector, ...alternatives) {
  const blocks = [];
  for (const s of [selector, ...alternatives]) {
    const needle = s + ' {';
    for (let at = css.indexOf(needle); at !== -1; at = css.indexOf(needle, at + 1)) {
      blocks.push({ at, text: readBlock(css, at) });
    }
  }
  blocks.sort((a, b) => a.at - b.at);
  const tokens = blocks.find((b) => b.text.includes(TOKEN_MARKER));
  if (!tokens) throw new Error(`لم تُعثر كتلة رموز للمحدِّد ${selector} في naf-theme.css`);
  return tokens.text;
}
