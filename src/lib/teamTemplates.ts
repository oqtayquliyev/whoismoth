// Quick table templates for the publish form: a ready role arrangement per project type, with a suggested
// price for each role and whether the roles work in order. Role titles come from the Role Market.
// Pure data, safe to import from client components.

export interface TemplateRole {
  title: string;
  cents: number;
  responsibilities: string;
}

export interface TeamTemplate {
  key: string;
  name: string;
  sequential: boolean;
  roles: TemplateRole[];
}

export const TEAM_TEMPLATES: TeamTemplate[] = [
  {
    key: 'landing',
    name: 'Landing page',
    sequential: true,
    roles: [
      { title: 'Copywriter', cents: 15000, responsibilities: 'Headline, sections and calls to action.' },
      { title: 'UI Designer', cents: 30000, responsibilities: 'Desktop and mobile design in Figma.' },
      { title: 'Software Engineer', cents: 40000, responsibilities: 'Build the page and connect the form.' },
      { title: 'Software QA Engineer', cents: 10000, responsibilities: 'Test on phones and browsers before launch.' },
    ],
  },
  {
    key: 'app',
    name: 'Mobile app',
    sequential: true,
    roles: [
      { title: 'Product Manager', cents: 40000, responsibilities: 'Scope, priorities and the release plan.' },
      { title: 'UI Designer', cents: 60000, responsibilities: 'Key screens and the design system.' },
      { title: 'Software Engineer', cents: 120000, responsibilities: 'Build and ship the agreed screens.' },
      { title: 'Software QA Engineer', cents: 25000, responsibilities: 'Test plan and device testing.' },
      { title: 'Accessibility Specialist', cents: 15000, responsibilities: 'Accessibility review of the main flows.' },
    ],
  },
  {
    key: 'store',
    name: 'Online store',
    sequential: false,
    roles: [
      { title: 'Product Photographer', cents: 25000, responsibilities: 'Product shots on white and in context.' },
      { title: 'Copywriter', cents: 12000, responsibilities: 'Product descriptions and collection pages.' },
      { title: 'SEO Specialist', cents: 15000, responsibilities: 'Titles, meta and structure for search.' },
      { title: 'Performance Marketer', cents: 20000, responsibilities: 'First paid campaign and tracking.' },
    ],
  },
  {
    key: 'brand',
    name: 'Brand and content',
    sequential: false,
    roles: [
      { title: 'Art Director', cents: 35000, responsibilities: 'Visual direction and brand guidelines.' },
      { title: 'Content Strategist', cents: 20000, responsibilities: 'Content plan and voice.' },
      { title: 'Social Media Manager', cents: 15000, responsibilities: 'First month of posts.' },
      { title: 'Proofreader', cents: 5000, responsibilities: 'Final check of every text.' },
    ],
  },
  {
    key: 'review',
    name: 'Product review',
    sequential: false,
    roles: [
      { title: 'Business Analyst', cents: 6000, responsibilities: 'Business case, risks and assumptions.' },
      { title: 'UI Designer', cents: 5000, responsibilities: 'Usability and design fixes.' },
      { title: 'Copywriter', cents: 4000, responsibilities: 'Copy fixes with rewrites.' },
      { title: 'Software QA Engineer', cents: 5000, responsibilities: 'Bugs with steps to reproduce.' },
    ],
  },
  {
    key: 'research',
    name: 'Market research',
    sequential: true,
    roles: [
      { title: 'Survey / Market Researcher', cents: 30000, responsibilities: 'Survey design and fieldwork.' },
      { title: 'Data Analyst', cents: 25000, responsibilities: 'Analysis and charts.' },
      { title: 'Strategy Analyst', cents: 20000, responsibilities: 'Findings and recommendations.' },
    ],
  },
];

/** Optional HR service: a professional who picks the roles and organises the team. */
export const HR_ROLE: TemplateRole = {
  title: 'HR Team Organizer',
  cents: 15000,
  responsibilities: 'Review the project, choose and adjust the roles, invite professionals and keep the team on schedule.',
};
