<script lang="ts">
	import type { ASTRootNode } from '#lib/classes/markdown/parser.interface.js';
	import MarkdownNodes from './MarkdownNodes.svelte';

	let {
		parsedContent,
		class: className = ''
	}: {
		parsedContent: ASTRootNode;
		class?: string;
	} = $props();
</script>

<div class="markdown {className}">
	<MarkdownNodes nodes={parsedContent.value} />
</div>