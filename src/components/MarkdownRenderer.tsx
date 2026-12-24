import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches [label](url), **bold**, *italic*, or `code`
  const tokenRegex =
    /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      nodes.push(
        <a
          key={`lnk_${keyCounter++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-sky-600 underline decoration-sky-400/50 underline-offset-2 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
        >
          {match[2]}
        </a>
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={`bld_${keyCounter++}`} className="font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <em key={`itl_${keyCounter++}`} className="italic">
          {match[5]}
        </em>
      );
    } else if (match[6]) {
      nodes.push(
        <code
          key={`cod_${keyCounter++}`}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-800 dark:bg-zinc-800 dark:text-zinc-200"
        >
          {match[6]}
        </code>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;
  let key = 0;

  const flushList = () => {
    if (!listItems) return;
    if (listItems.ordered) {
      elements.push(
        <ol
          key={`ol_${key++}`}
          className="my-2 list-decimal space-y-1 pl-5 text-[13.5px] leading-relaxed text-[#0F172A] dark:text-zinc-200"
        >
          {listItems.items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul
          key={`ul_${key++}`}
          className="my-2 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-[#0F172A] dark:text-zinc-200"
        >
          {listItems.items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      flushList();
      elements.push(
        <hr
          key={`hr_${key++}`}
          className="my-3 border-[#E2E8F0] dark:border-[#27272A]"
        />
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'mt-3 mb-1.5 text-[15px] font-semibold text-[#0F172A] dark:text-[#FAFAFA]'
          : level === 2
          ? 'mt-2.5 mb-1 text-[14px] font-semibold text-[#0F172A] dark:text-[#FAFAFA]'
          : 'mt-2 mb-1 text-[13.5px] font-semibold text-[#0F172A] dark:text-[#FAFAFA]';
      elements.push(
        <h4 key={`h_${key++}`} className={cls}>
          {renderInline(text)}
        </h4>
      );
      continue;
    }

    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (listItems && listItems.ordered) {
        flushList();
      }
      if (!listItems) {
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(ulMatch[1]);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listItems && !listItems.ordered) {
        flushList();
      }
      if (!listItems) {
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(olMatch[1]);
      continue;
    }

    flushList();
    elements.push(
      <p
        key={`p_${key++}`}
        className="my-1.5 text-[13.5px] leading-relaxed text-[#0F172A] dark:text-zinc-200"
      >
        {renderInline(trimmed)}
      </p>
    );
  }

  flushList();
  return <div className="space-y-0.5 break-words">{elements}</div>;
}
