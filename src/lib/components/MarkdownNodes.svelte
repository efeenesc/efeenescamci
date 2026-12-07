<script lang="ts">
	import type { ASTNode } from '#lib/classes/markdown/parser.interface.js';
	import MarkdownNode from './MarkdownNode.svelte';

	let { nodes }: { nodes: ASTNode[] } = $props();
</script>

{#each nodes as node (node)}
	<MarkdownNode {node} />
{/each}