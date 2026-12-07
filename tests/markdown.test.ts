import { describe, it, expect } from 'vitest';
import { MarkdownLexer } from '#lib/classes/markdown/lexer.js';
import { MarkdownParser } from '#lib/classes/markdown/parser.js';

// Loose node shape for assertions: the real ASTNode union is strict about
// `value` (string vs ASTNode[]) and doesn't include every node type the
// parser emits at runtime (e.g. BREAKLINE is cast with `as any` upstream).
type TestNode = {
	type: string;
	value?: any;
	url?: string;
	level?: number;
};

function parse(input: string): TestNode[] {
	return new MarkdownParser().parse(
		new MarkdownLexer().tokenize(input)
	).value as unknown as TestNode[];
}

/** Collects every node in the tree depth-first. */
function collect(nodes: TestNode[]): TestNode[] {
	const out: TestNode[] = [];
	for (const n of nodes) {
		out.push(n);
		if (Array.isArray(n.value)) {
			out.push(...collect(n.value as TestNode[]));
		}
	}
	return out;
}

describe('markdown lexer', () => {
	const lex = (s: string) => new MarkdownLexer().tokenize(s);

	it('groups runs of special characters into single tokens', () => {
		const tokens = lex('## Title');
		expect(tokens[0]).toEqual({ type: '##' });
	});

	it('treats a "#" without a trailing space as text', () => {
		// '#' requires endsWith ' ' to be a heading token
		const tokens = lex('#NoSpace');
		expect(tokens.some((t) => t.type === '#')).toBe(false);
		expect(tokens[0].type).toBe('text');
		expect(tokens[0].value).toContain('#');
	});

	it('tokenizes ordered list markers', () => {
		const tokens = lex('1. item');
		const n = tokens.find((t) => t.type === 'n.');
		expect(n).toBeDefined();
		expect(n!.value).toBe('1');
	});

	it('treats numbers not at line start as text', () => {
		const tokens = lex('a 1.5');
		expect(tokens.some((t) => t.type === 'n.')).toBe(false);
	});
});

describe('markdown parser', () => {
	it('parses plain text into a paragraph', () => {
		const nodes = parse('hello world');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('PARAGRAPH');
		expect(nodes[0].value[0]).toMatchObject({ type: 'TEXT', value: 'hello world' });
	});

	it('parses headings with their level', () => {
		const h1 = parse('# Title')[0];
		expect(h1.type).toBe('HEADING');
		expect(h1).toMatchObject({ level: 1 });
		expect(h1.value[0]).toMatchObject({ type: 'TEXT', value: 'Title' });

		const h6 = parse('###### Deep')[0];
		expect(h6).toMatchObject({ type: 'HEADING', level: 6 });
	});

	it('parses bold, italic and strikethrough', () => {
		const bold = parse('**b**')[0].value[0];
		expect(bold.type).toBe('BOLD');
		expect(bold.value[0]).toMatchObject({ type: 'TEXT', value: 'b' });

		const italic = parse('*i*')[0].value[0];
		expect(italic.type).toBe('ITALIC');

		const strike = parse('~~s~~')[0].value[0];
		expect(strike.type).toBe('STRIKETHROUGH');

		const strong = parse('***x***')[0].value[0];
		expect(strong.type).toBe('STRONG');
	});

	it('leaves unmatched emphasis markers as text', () => {
		const nodes = parse('a * b');
		expect(collect(nodes).some((n) => n.type === 'ITALIC')).toBe(false);
	});

	it('parses inline code', () => {
		const nodes = parse('`code`');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('INLINECODE');
		expect(nodes[0].value[0]).toMatchObject({ type: 'TEXT', value: 'code' });

		// Surrounded by text, the code node is a child of the paragraph
		const mixed = parse('use `code` here')[0];
		expect(mixed.type).toBe('PARAGRAPH');
		expect(mixed.value).toHaveLength(3);
		expect(mixed.value[1]).toMatchObject({ type: 'INLINECODE' });
	});

	it('parses block code and preserves newlines', () => {
		// NOTE: the lexer eats the newline directly after the opening fence
		// (it acts as the token delimiter) — original behavior, kept for parity.
		// A trailing newline after the closing fence is required for the
		// closing fence to tokenize cleanly.
		const nodes = parse('```\nfn main() {}\n```\n');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('BLOCKCODE');
		expect(nodes[0].value[0]).toMatchObject({
			type: 'TEXT',
			value: 'fn main() {}\n'
		});
	});

	it('keeps link syntax out of the tree inside block code', () => {
		const nodes = parse('```\n[x](y)\n```\n');
		const all = collect(nodes);
		expect(all.some((n) => n.type === 'LINK')).toBe(false);
		expect(all.some((n) => n.type === 'BLOCKCODE')).toBe(true);
	});

	it('parses unordered lists', () => {
		const nodes = parse('- a\n- b');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('UNORDEREDLIST');
		expect(nodes[0].value).toHaveLength(2);
		expect(nodes[0].value[0].type).toBe('LISTITEM');
		expect(nodes[0].value[0].value[0]).toMatchObject({ type: 'TEXT', value: 'a' });
	});

	it('parses ordered lists', () => {
		const nodes = parse('1. a\n2. b');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('ORDEREDLIST');
		expect(nodes[0].value).toHaveLength(2);
		expect(nodes[0].value[1].value[0]).toMatchObject({ type: 'TEXT', value: 'b' });
	});

	it('parses blockquotes', () => {
		const nodes = parse('> quoted');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('BLOCKQUOTE');
		expect(nodes[0].value[0]).toMatchObject({ type: 'TEXT', value: 'quoted' });
	});

	it('parses links', () => {
		const nodes = parse('[Google](https://google.com)');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('LINK');
		expect(nodes[0].url).toBe('https://google.com');
		expect(nodes[0].value[0]).toMatchObject({ type: 'TEXT', value: 'Google' });
	});

	it('parses images', () => {
		const nodes = parse('![alt text](image.png)');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('IMAGE');
		expect(nodes[0].url).toBe('image.png');
	});

	it('parses <br> into a BREAKLINE node', () => {
		// NOTE: the lexer only emits a ">" token when followed by a space or
		// newline (original behavior) — "<br>" glued to text stays literal.
		const nodes = parse('<br>\n');
		expect(nodes).toHaveLength(1);
		expect(nodes[0].type).toBe('BREAKLINE');

		const literal = parse('a<br>b');
		expect(collect(literal).some((n) => n.type === 'BREAKLINE')).toBe(false);
	});

	it('splits paragraphs on blank lines', () => {
		const nodes = parse('first\n\nsecond');
		expect(nodes).toHaveLength(2);
		expect(nodes.every((n) => n.type === 'PARAGRAPH')).toBe(true);
		expect(nodes[0].value[0].value).toBe('first');
		expect(nodes[1].value[0].value).toBe('second');
	});

	it('handles a full blog-post-style document', () => {
		const doc = [
			'# My Post',
			'',
			'Some **bold** text with `code`.',
			'',
			'- item one',
			'- item two',
			'',
			'> a quote',
			'',
			'```',
			'const x = 1;',
			'```'
		].join('\n');

		const nodes = parse(doc);
		const types = nodes.map((n) => n.type);
		expect(types).toContain('HEADING');
		expect(types).toContain('UNORDEREDLIST');
		expect(types).toContain('BLOCKQUOTE');
		expect(types).toContain('BLOCKCODE');
	});
});
describe('line endings', () => {
	it('parses CRLF markdown the same as LF', () => {
		const md = '- one\n- two\n\n## Heading\n\nText';
		const parse = (input: string) => new MarkdownParser().parse(new MarkdownLexer().tokenize(input));
		const lf = parse(md);
		const crlf = parse(md.replace(/\n/g, '\r\n'));
		expect(crlf).toEqual(lf);
	});
});
