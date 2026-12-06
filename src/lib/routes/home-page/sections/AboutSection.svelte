<script lang="ts">
	import { heading } from '@stores/heading-toc';
</script>

<div class="flex w-full flex-col">
	<h1
		use:heading
		class="mb-4 self-start text-2xl font-extrabold text-accent1 md:text-3xl lg:text-4xl"
	>
		About
	</h1>
	<div class="z-[1] flex w-full flex-col gap-2 self-center rounded-xl">
		<p>
			I develop websites, desktop programs, mobile apps; increase organizational
			security, automate business-critical workflows, manage cloud
			infrastructure; experiment with ideas, take on new challenges, reinvent
			the wheel, and have fun.
		</p>

		<p class="mt-2">
			I started programming in 2021 with the intent to create fun websites to
			share with friends. It quickly replaced all my other hobbies. I then
			naturally gravitated towards the backend over time in order to create
			websites that serve dynamic content.
		</p>

		<p class="mt-2">
			I have 3 years of professional experience where I worked with a plethora
			of different technologies and informally wore many hats:
		</p>
		<ul class="hats-list ml-6 mt-2 list-disc">
			<li>Cloud Infrastructure Engineer</li>
			<li>Data Analyst</li>
			<li>Systems Administrator</li>
			<li>IT Support Specialist</li>
			<li>Information Security Manager <small>(ISO 27001)</small></li>
		</ul>
		<span class="block"
			>...and of course:
			<span class="fullstack-item">Full Stack Developer.</span></span
		>
	</div>
</div>

<style>
	.hats-list li:not(:last-of-type) {
		margin-bottom: 5px;
	}
</style>