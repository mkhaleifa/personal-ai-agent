import type { ReactNode } from "react";

function inline(content: string): ReactNode[] {
    const pattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_|https?:\/\/[^\s<]+)/g;
    const nodes: ReactNode[] = [];
    let cursor = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content))) {
        if (match.index > cursor) nodes.push(content.slice(cursor, match.index));
        const token = match[0];
        const key = `${match.index}-${token}`;

        if (token.startsWith("**") || token.startsWith("__")) {
            nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
        } else if (token.startsWith("`")) {
            nodes.push(<code key={key} className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[0.9em]">{token.slice(1, -1)}</code>);
        } else if (token.startsWith("*") || token.startsWith("_")) {
            nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
        } else {
            const href = token.replace(/[),.!?]+$/, "");
            const trailing = token.slice(href.length);
            nodes.push(<a key={key} href={href} target="_blank" rel="noreferrer" className="text-indigo-700 underline underline-offset-2">{href}</a>);
            if (trailing) nodes.push(trailing);
        }

        cursor = match.index + token.length;
    }

    if (cursor < content.length) nodes.push(content.slice(cursor));
    return nodes;
}

export function MarkdownContent({ content }: { content: string }) {
    const lines = content.replace(/\r\n?/g, "\n").split("\n");
    const blocks: ReactNode[] = [];
    let paragraph: string[] = [];
    let list: string[] = [];
    let listKind: "ul" | "ol" | null = null;
    let code: string[] | null = null;

    const flushParagraph = () => {
        if (!paragraph.length) return;
        blocks.push(<p key={`p-${blocks.length}`}>{paragraph.map(inline).flatMap((part, index) => index ? [<br key={`br-${index}`} />, ...part] : part)}</p>);
        paragraph = [];
    };
    const flushList = () => {
        if (!listKind || !list.length) return;
        const Tag = listKind;
        blocks.push(<Tag key={`list-${blocks.length}`} className="my-2 space-y-1 pl-6 marker:text-stone-400">{list.map((item, index) => <li key={index}>{inline(item)}</li>)}</Tag>);
        list = [];
        listKind = null;
    };

    for (const line of lines) {
        if (line.trimStart().startsWith("```")) {
            flushParagraph();
            flushList();
            if (code) {
                blocks.push(<pre key={`code-${blocks.length}`} className="my-3 overflow-x-auto rounded-xl bg-stone-950 p-4 text-sm text-stone-100"><code>{code.join("\n")}</code></pre>);
                code = null;
            } else code = [];
            continue;
        }
        if (code) { code.push(line); continue; }
        if (!line.trim()) { flushParagraph(); flushList(); continue; }

        const heading = /^(#{1,6})\s+(.+)$/.exec(line);
        if (heading) {
            flushParagraph(); flushList();
            const level = heading[1].length;
            const className = level <= 2 ? "mt-4 text-lg font-semibold" : "mt-3 font-semibold";
            blocks.push(<div key={`h-${blocks.length}`} role={`heading`} aria-level={level} className={className}>{inline(heading[2])}</div>);
            continue;
        }

        const item = /^\s*(?:[-*+]\s+|\d+[.)]\s+)(.+)$/.exec(line);
        if (item) {
            flushParagraph();
            const kind = /^\s*\d/.test(line) ? "ol" : "ul";
            if (listKind && listKind !== kind) flushList();
            listKind = kind;
            list.push(item[1]);
            continue;
        }

        flushList();
        paragraph.push(line);
    }

    flushParagraph();
    flushList();
    if (code) blocks.push(<pre key={`code-${blocks.length}`} className="overflow-x-auto rounded-xl bg-stone-950 p-4 text-sm text-stone-100"><code>{code.join("\n")}</code></pre>);

    return <div className="space-y-2 [&_p]:whitespace-pre-wrap">{blocks}</div>;
}
