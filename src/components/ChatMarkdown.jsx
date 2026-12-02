import React from 'react';

// The assistant can emit text and these inline formats. No token produces a URL or HTML.
function inline(text, depth = 0) {
  if (depth >= 3) return text;
  const formatting = /\\([\\*_])|!?\[([^\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)|(\*{3}|_{3}|\*{2}|_{2}|\*|_)(?![\s*_])([^\n]*?\S)\3(?![*_])/g;
  const children = [];
  let end = 0;
  for (const match of text.matchAll(formatting)) {
    if (match.index > end) children.push(text.slice(end,match.index));
    const [token,escaped,label,marker,body] = match;
    const key = match.index;
    if (escaped !== undefined) children.push(escaped);
    else if (label !== undefined) children.push(label);
    else if (marker[0] === '_' && /\w/.test(text[match.index-1] ?? '')) children.push(token);
    else if (marker.length === 3) children.push(<strong key={key}><em>{inline(body,depth+1)}</em></strong>);
    else if (marker.length === 2) children.push(<strong key={key}>{inline(body,depth+1)}</strong>);
    else children.push(<em key={key}>{inline(body,depth+1)}</em>);
    end = match.index+token.length;
  }
  if (end < text.length) children.push(text.slice(end));
  return children;
}

const item = /^ {0,3}(?:([-+*])|(\d{1,4})[.)])\s+(.+)$/;

export function ChatMarkdown({text}) {
  const lines = text.replace(/\r\n?/g,'\n').split('\n');
  const blocks = [];
  let current;
  for (const line of lines) {
    if (!line.trim()) {
      current = null;
      continue;
    }
    const match = line.match(item);
    const type = match ? (match[2] ? 'ol' : 'ul') : 'p';
    if (current?.type !== type) {
      current = {type,start:match?.[2],lines:[]};
      blocks.push(current);
    }
    current.lines.push(match ? match[3] : line);
  }
  return <div className="ai-answer-text">
    {blocks.map(({type:Tag,lines,start},index)=>Tag === 'p'
      ? <p key={index}>{lines.map((line,n)=><React.Fragment key={n}>
        {n > 0 && <br/>}{inline(line)}
      </React.Fragment>)}</p>
      : <Tag key={index} start={start ? Number(start) : undefined}>
        {lines.map((line,n)=><li key={n}>{inline(line)}</li>)}
      </Tag>)}
  </div>;
}
