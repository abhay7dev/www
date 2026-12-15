// Experience timeline, newest first. start/end are 'YYYY-MM'; end: null means current. link is optional.
export const experience = [
	{
		role: 'Systems Development Engineer Intern',
		org: 'Amazon',
		start: '2026-06',
		end: '2026-09',
		// TODO(Abhay): check what you're allowed to say publicly, and add results once you have them.
		summary:
			"On Amazon Leo's Government Business Systems team, I worked on making complicated SAP tasks easier for the roughly 400 people who do them. I built an AWS pipeline that automatically loads the team's standard operating procedures into a vector database, so custom Strands agents can look things up in SAP and make changes there on their own. Built with Bedrock, Lambda, EventBridge, the CDK, and TypeScript.",
		link: null
	},
	{
		role: 'Software Engineer Intern',
		org: 'Pnyx News',
		start: '2024-08',
		end: '2024-11',
		summary:
			'An early-stage AI news startup. I connected LangChain to Supabase, API Gateway, and Lambda to store, search, and analyze articles as vectors, and used Python tools to make text and image embeddings for sorting sources.',
		link: null
	},
	{
		role: 'Data Specialist',
		org: 'Pacific Capital Resource Group',
		start: '2023-08',
		end: '2025-06',
		summary:
			'Mostly a data migration job: converting files and sorting more than 1,000 sensitive financial documents into a CRM. Converting each file by hand took about 40 seconds, so I wrote a Java tool that does each one in under a second, saving the team more than 100 hours. I also helped onboard new interns, working between them and senior management.',
		link: null
	}
];
