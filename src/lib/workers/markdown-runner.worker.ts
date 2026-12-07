/// <reference lib="webworker" />

import { MarkdownLexer } from '#lib/classes/markdown/lexer.js';
import { MarkdownParser } from '#lib/classes/markdown/parser.js';

addEventListener('message', ({ data }) => {
	const mdTree = new MarkdownParser().parse(new MarkdownLexer().tokenize(data));
	postMessage(mdTree);
});
