// Experience timeline, newest first. start/end are 'YYYY-MM'; end: null means current. link is optional.
// summary is Markdown (links, **bold**, lists, …), rendered at build time.
export const experience = [
	{
		role: 'Systems Development Engineer Intern',
		org: 'Amazon',
		start: '2026-06',
		end: '2026-09',
		summary:
			"I was a part of [Amazon Leo](https://leo.amazon.com/us/government)'s Government Business Systems Team. Our team handled the business software infrastructure for the business teams (including ERP and other software). My work revolved around the implementation of AI Agents that allow for interaction with Business APIs in natural language. This required the implementation of infrastructure (lots of whiteboarding &#x1F605;), agentic tooling, and data discovery tools, and I later expanded to data visualization tools.<br>Along with the work I was doing, that Summer brought along a completely new city to explore, and getting to meet new people and explore a new city all alone was an incredibly fun and valuable experience.",
		link: null
	},
	{
		role: 'Software Engineer Intern',
		org: 'Pnyx News',
		start: '2024-08',
		end: '2024-11',
		summary:
			'I was at an early-stage AI news startup for a short period of time. My work revolved around implementing LangChain with Supabase and various AWS services to store, search, and analyze articles. This was my introduction to RAG and content embeddings as a component of AI technology. Our goal was to automate the retrieval and synthesis of news from a variety of sources, providing an all-encompassing view of a news story, letting users consider multiple opinions on topics.',
		link: null
	},
	{
		role: 'Data Specialist',
		org: 'Pacific Capital Resource Group',
		start: '2023-08',
		end: '2025-06',
		summary:
			'Part time role at a independent financial advisory and wealth management firm for ~2 years. Worked on file conversion and sorting with CRM software. Converting each file by hand took about 40 seconds, so I took the initiative to write a Java tool that does each one in under a second. I also helped onboard new interns, working between them and my manager to help them get set up.',
		link: null
	}
];
