import type { ASTNode } from '@classes/markdown/parser.interface';
import { parseMarkdownSync } from '@services/markdown-runner';

export interface StaticTocItem {
	label: string;
	type: number;
}

// Must match the section titles rendered on the home page.
const HOME_SECTIONS: StaticTocItem[] = ['About', 'Themes', 'Experiments', 'Shorts'].map((label) => ({
	label,
	type: 1
}));

function text(node: ASTNode): string {
	if (node.type === 'IMAGE' || node.type === 'HTMLIMG') return '';
	if (typeof node.value === 'string') return node.value;
	return Array.isArray(node.value) ? node.value.map(text).join('') : '';
}

function headings(nodes: ASTNode[], out: StaticTocItem[]) {
	for (const node of nodes) {
		if (node.type === 'HEADING') out.push({ label: text(node).trim(), type: node.level });
		else if (Array.isArray(node.value)) headings(node.value as ASTNode[], out);
	}
	return out;
}

/** The headings a page will register once hydrated, so the dock can render them during SSR. */
export function staticToc(pathname: string, markdown?: string | null): StaticTocItem[] {
	if (pathname === '/') return HOME_SECTIONS;
	if (markdown) return headings(parseMarkdownSync(markdown).value, []);
	return [];
}
