<script lang="ts">
	import type { ASTNode } from '@classes/markdown/parser.interface';
	import MarkdownNode from './MarkdownNode.svelte';

	let { nodes }: { nodes: ASTNode[] } = $props();
</script>

{#each nodes as node (node)}
	<MarkdownNode {node} />
{/each}