<script lang="ts">
	import type { ASTNode } from '#lib/classes/markdown/parser.interface.js';
	import MarkdownNode from './MarkdownNode.svelte';
	import { heading, headingSlug } from '#lib/stores/heading-toc.js';
	import HeadingAnchor from './HeadingAnchor.svelte';
	import { imageFullscreen } from '#lib/directives/image-fullscreen.js';

	let { node }: { node: ASTNode } = $props();

	/** Port of the Angular MarkdownRendererDirective's `extractText` helper. */
	function extractText(content: ASTNode[] | string | undefined): string {
		if (!content) return '';
		if (typeof content === 'string') return content;
		let out = '';
		for (const c of content) {
			if (c.type === 'TEXT') out += String(c.value ?? '');
			else if (c.value)
				out += extractText(c.value as ASTNode[] | string | undefined);
		}
		return out.trim();
	}

	function divAlignClass(align: string): string {
		switch (align) {
			case 'left':
				return 'md-div-left';
			case 'center':
				return 'md-div-center';
			case 'right':
				return 'md-div-right';
			default:
				return '';
		}
	}

	function divStyle(node: Extract<ASTNode, { type: 'HTMLDIV' }>): string {
		let style = '';
		for (const [k, v] of Object.entries(node.props)) {
			if (k === 'width') {
				// yes, I'm not checking if the value has anything unexpected
				style += `width: ${v}; `;
			}
		}
		return style;
	}

	function hideBrokenImage(e: Event) {
		(e.currentTarget as HTMLImageElement).style.display = 'none';
	}
</script>

{#if node.type === 'TEXT'}
	{node.value}
{:else if node.type === 'PARAGRAPH'}
	<p>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</p>
{:else if node.type === 'HTMLBR'}
	<br />
{:else if node.type === 'ORDEREDLIST'}
	<ol>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</ol>
{:else if node.type === 'UNORDEREDLIST'}
	<ul>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</ul>
{:else if node.type === 'LISTITEM'}
	<li>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</li>
{:else if node.type === 'STRONG'}
	<strong
		><em>
			{#each node.value as child (child)}
				<MarkdownNode node={child} />
			{/each}
		</em></strong
	>
{:else if node.type === 'INLINECODE'}
	<code>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</code>
{:else if node.type === 'BLOCKCODE'}
	<code>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</code>
{:else if node.type === 'BLOCKQUOTE'}
	<blockquote>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</blockquote>
{:else if node.type === 'HEADING'}
	{@const title = extractText(node.value)}
	<svelte:element this={'h' + node.level} id={headingSlug(title)} class="link-icon" use:heading>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}<HeadingAnchor text={title} />
	</svelte:element>
{:else if node.type === 'BOLD'}
	<strong>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</strong>
{:else if node.type === 'ITALIC'}
	<em>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</em>
{:else if node.type === 'STRIKETHROUGH'}
	<del>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</del>
{:else if node.type === 'LINK'}
	<a href={node.url} target="_blank" rel="noopener noreferrer">
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</a>
{:else if node.type === 'IMAGE'}
	<img
		use:imageFullscreen
		src={node.url}
		alt={extractText(node.value)}
		onerror={hideBrokenImage}
	/>
{:else if node.type === 'HTMLDIV'}
	<div class={divAlignClass(node.props.align)} style={divStyle(node)}>
		{#each node.value as child (child)}
			<MarkdownNode node={child} />
		{/each}
	</div>
{/if}