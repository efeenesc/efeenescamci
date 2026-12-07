import { MarkdownLexer } from '#lib/classes/markdown/lexer.js';
import { MarkdownParser } from '#lib/classes/markdown/parser.js';
import type { ASTRootNode } from '#lib/classes/markdown/parser.interface.js';
import MarkdownRunnerWorker from '#lib/workers/markdown-runner.worker.js?worker';

/**
 * Runs the custom markdown lexer+parser off the main thread, mirroring the
 * Angular markdown-runner worker. Falls back to synchronous parsing if workers
 * are unavailable (e.g. during SSR or in environments without worker support).
 */
export function parseMarkdownOffThread(input: string): Promise<ASTRootNode> {
	return new Promise((resolve) => {
		if (typeof Worker === 'undefined') {
			// Synchronous fallback (server-side or no worker support)
			const tree = new MarkdownParser().parse(
				new MarkdownLexer().tokenize(input)
			);
			resolve(tree);
			return;
		}

		const worker = new MarkdownRunnerWorker();
		worker.onmessage = ({ data }) => {
			resolve(data as ASTRootNode);
			worker.terminate();
		};
		worker.postMessage(input);
	});
}

/** Synchronous parse — used during SSR where workers aren't available. */
export function parseMarkdownSync(input: string): ASTRootNode {
	return new MarkdownParser().parse(new MarkdownLexer().tokenize(input));
}
