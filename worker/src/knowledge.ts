/**
 * Hard-coded, verified knowledge base for Ranjith Aruchamy's AI Recruiter Assistant.
 *
 * Maintenance guide:
 * - Edit fields here whenever you add new projects, skills, or availability updates.
 * - Keep sensitive/private fields OUT of this file (no CTC/salary, home address, or family details).
 * - The assistant is strictly instructed to answer ONLY from this object.
 */

export interface ProjectCaseStudy {
  id: string;
  client: string;
  title: string;
  timeframe: string;
  domain: string;
  summary: string;
  architectureAndContributions: string[];
  quantifiedImpact: string[];
  techStack: string[];
  starStories: Array<{
    topic: string;
    situation: string;
    task: string;
    action: string;
    result: string;
  }>;
}

export interface CareerRole {
  timeframe: string;
  role: string;
  company: string;
  highlights: string;
}

export interface KnowledgeBase {
  identity: {
    fullName: string;
    headline: string;
    location: string;
    totalExperienceYears: string;
    javaSpringBootYears: string;
    currentStatus: string;
    targetRoles: string[];
    workPreferences: {
      preferredLocations: string[];
      workModes: string[];
      relocationNote: string;
    };
  };
  contact: {
    email: string;
    phone: string;
    phoneUsageRule: string;
    linkedin: string;
    github: string;
    scalerProfile: string;
    resumeUrl: string;
    portfolioUrl: string;
  };
  recruiterLogistics: {
    noticePeriod: string;
    compensationPolicy: string;
    reasonForExploring: string;
  };
  employerHistoryNote: string;
  careerTimeline: CareerRole[];
  education: Array<{
    degree: string;
    institution: string;
    year: string;
    notes?: string;
  }>;
  skills: {
    backend: string[];
    databases: string[];
    cloudAndDevOps: string[];
    observabilityAndOnCall: string[];
    toolsAndMessaging: string[];
    aiAugmentedEngineering: string[];
    currentlyUpskilling: string[];
  };
  projects: ProjectCaseStudy[];
  aiEngineeringJourney: {
    summary: string;
    toolsAndFrameworks: string[];
    enterpriseMcpIntegrations: string[];
    customAgentsBuilt: string[];
    personalAiProjects: string[];
    measuredImpact: string;
  };
  recognitionAndPerformance: {
    awards: string[];
    annualRatings: Array<{ year: number; rating: string; evaluator: string }>;
    featured2025Quote: string;
    testimonialsSummary: Array<{ author: string; context: string; takeaway: string }>;
    leadershipAndHiring: string[];
  };
  honestGapsAndFitGuidance: {
    strongestFitFor: string[];
    honestGapsAndLimitations: string[];
  };
  strictPrivacyGuardrails: {
    neverDisclose: string[];
  };
}

export const KNOWLEDGE_BASE: KnowledgeBase = {
  identity: {
    fullName: 'Ranjith Aruchamy',
    headline: 'Senior Backend Engineer (Java, Spring Boot, Microservices, AI-Augmented Engineering)',
    location: 'Bangalore, India',
    totalExperienceYears: '7+ years (started May 2019)',
    javaSpringBootYears: '6+ years building production Java & Spring Boot microservices',
    currentStatus: 'Open to new Senior Backend / SDE-3 / Staff-track backend engineering opportunities',
    targetRoles: [
      'Senior Backend Engineer',
      'Senior Software Engineer (Java / Distributed Systems)',
      'SDE-3 / Technical Lead (Backend)',
      'Backend Engineer on AI-native or AI-integrated platforms',
    ],
    workPreferences: {
      preferredLocations: ['Bangalore, India', 'Remote'],
      workModes: ['Hybrid within Bangalore', 'Onsite in Bangalore', 'Full Remote'],
      relocationNote:
        'Prefers roles based in Bangalore (hybrid or onsite within Bangalore) or remote opportunities.',
    },
  },

  contact: {
    email: 'ranjith191098@gmail.com',
    phone: '+91-9092111417',
    phoneUsageRule:
      'Share the phone number only when a recruiter or hiring manager asks how to contact or call Ranjith regarding a job opportunity (do not volunteer it unprompted in unrelated answers).',
    linkedin: 'https://www.linkedin.com/in/ranjith-aruchamy/',
    github: 'https://github.com/RanjithAruchamy',
    scalerProfile: 'https://www.scaler.com/academy/profile/09fc8adb60e7/',
    resumeUrl: 'https://ranjitharuchamy.github.io/portfolio-website/resume.pdf',
    portfolioUrl: 'https://ranjitharuchamy.github.io/portfolio-website/portfolio.html',
  },

  recruiterLogistics: {
    noticePeriod:
      'Official notice period is 60 days; negotiable down to 45 days at the earliest (cannot join in less than 45 days).',
    compensationPolicy:
      'Ranjith prefers to discuss compensation directly once there is mutual alignment on the role and scope — reach out at ranjith191098@gmail.com, on LinkedIn, or at +91-9092111417.',
    reasonForExploring:
      'Looking for opportunities with larger distributed-systems scale, deeper architectural ownership, and AI-native engineering environments.',
  },

  employerHistoryNote:
    'Ranjith has remained with the same organization since starting in May 2019 — he began at ATMECS Technologies, which was acquired by Sutherland Digital Global Pvt Ltd in 2025 (moving payroll to Sutherland). This continuity explains why earlier recognition such as the Trailblazer Award references ATMECS while his current designation is with Sutherland Digital Global Pvt Ltd.',

  careerTimeline: [
    {
      timeframe: '2023 – Present',
      role: 'Senior Software Engineer',
      company: 'Sutherland Digital Global Pvt Ltd (formerly ATMECS Technologies, acquired 2025)',
      highlights:
        'Technical lead on enterprise backend systems, mentoring backend developers, driving architecture & design decisions, and owning production stability and AI workflow integrations across global client engagements.',
    },
    {
      timeframe: '2021 – 2023',
      role: 'Software Engineer',
      company: 'ATMECS Technologies (now Sutherland Digital Global Pvt Ltd)',
      highlights:
        'Built Java/Spring Boot microservices, REST APIs, RabbitMQ async pipelines, and multi-tenant architecture for FinTech clients, owning features end-to-end.',
    },
    {
      timeframe: 'May 2019 – 2021',
      role: 'Associate Software Engineer',
      company: 'ATMECS Technologies (now Sutherland Digital Global Pvt Ltd)',
      highlights:
        'Started as a trainee software engineer, delivered enterprise SaaS integrations for Citrix Workspace (JavaScript, REST APIs, OAuth 2.0), and transitioned into Java/Spring Boot backend systems.',
    },
  ],

  education: [
    {
      degree: 'M.Tech / ME in Software Systems',
      institution: 'BITS Pilani',
      year: '2024',
      notes: 'Completed via work-integrated learning while working full-time.',
    },
    {
      degree: 'B.Tech / BE in Electronics & Communication',
      institution: 'Sri Krishna Arts & Science (Graduated 2019)',
      year: '2019',
    },
  ],

  skills: {
    backend: [
      'Java',
      'Spring Boot',
      'Dropwizard',
      'Hibernate',
      'Microservices Architecture',
      'REST APIs',
      'Multi-Tenant Architecture',
      'OAuth 2.0 / SSO',
      'JavaScript (enterprise API integrations)',
      'Ruby on Rails (migration background)',
      'Thrift',
    ],
    databases: [
      'MySQL (query optimization, join tuning, indexing, bulk inserts)',
      'Oracle Database',
      'SQL',
    ],
    cloudAndDevOps: ['Docker', 'Kubernetes (including CronJobs)', 'Jenkins', 'Spinnaker'],
    observabilityAndOnCall: [
      'Datadog (logs, monitors, alerts)',
      'Grafana',
      'Kibana',
      'Splunk',
      'PagerDuty',
      'Slack Incident Alerting',
    ],
    toolsAndMessaging: [
      'RabbitMQ',
      'AWS SQS',
      'JUnit',
      'Postman',
      'Git',
      'GitHub',
      'Bitbucket',
      'Jira',
    ],
    aiAugmentedEngineering: [
      'GitHub Copilot (custom agents & team skills)',
      'Claude Code',
      'ChatGPT',
      'MCP (Model Context Protocol) integrations',
      'Agentic AI proxy/mediator architectures',
      'RAG & LangChain (personal AI projects)',
      'AI-assisted code review, architecture review, and SQL optimization',
    ],
    currentlyUpskilling: [
      'Data Structures & Algorithms (DSA)',
      'Low-Level Design (LLD)',
      'High-Level System Design (HLD)',
      'Advanced SQL Optimization',
      'AI/RAG workflows via Scaler Academy & hands-on builds',
    ],
  },

  projects: [
    {
      id: 'finvi',
      client: 'Finvi',
      title: 'Multi-Tenant Debt Collection Platform & AI Integration',
      timeframe: 'March 2021 – August 2024, and January 2026 – Present',
      domain: 'FinTech — Multi-Tenant Debt Collection SaaS',
      summary:
        'Built a multi-tenant debt collection platform from the ground up, led two scrum teams, and later returned in Jan 2026 to drive platform stabilization, a 15× import throughput gain, and an AI-assisted workflow integration.',
      architectureAndContributions: [
        'Designed 2–3 core microservices from scratch including audit history, notifications, static data management, and automated action processing.',
        'Implemented secure multi-tenant agency isolation supporting independent tenant configurations and data access.',
        'Used RabbitMQ for asynchronous inter-service messaging and JUnit + Postman for automated unit and API verification.',
        'Migrated persistence from Oracle DB to MySQL and optimized complex SQL queries via join refactoring and targeted indexing.',
        'Led 2 scrum teams with 4 backend developers, mentored junior engineers via code reviews/debugging, and collaborated directly with product owners and cross-functional teams.',
        'Handled post-GA high-priority production maintenance using Datadog log analysis for rapid turnaround fixes.',
        'Since Jan 2026: Built the mediator/proxy layer connecting the debt collection UI, Okta auth, an agentic runtime, and custom MCP tools so collection agents can summarize debt accounts and admins can generate complex configurations from plain English.',
        'Created custom GitHub Copilot agents (Architect, Code Reviewer, Developer, QA) and shared reusable project skills/knowledge bases across the team.',
      ],
      quantifiedImpact: [
        'Increased placement import throughput 15×: from 20 accounts/min to 300 accounts/min by replacing per-account inter-service API calls with a database-driven bulk insert pipeline.',
        'Cut processing time for a 10,000-account placement file from ~5–6 hours down to ~45–50 minutes.',
        'Led 2 scrum teams (4 backend developers) across core platform delivery.',
      ],
      techStack: [
        'Java',
        'Spring Boot',
        'Hibernate',
        'Microservices',
        'RabbitMQ',
        'MySQL',
        'Oracle DB',
        'Datadog',
        'Jenkins',
        'JUnit',
        'Okta',
        'MCP / Agentic Runtime',
      ],
      starStories: [
        {
          topic: '15× Placement Import Throughput Optimization',
          situation:
            'After returning to Finvi in Jan 2026, large agency placement files (e.g., 10,000 accounts) took 5–6 hours to process at ~20 accounts/min, causing severe bottlenecks.',
          task: 'Stabilize the platform and drastically speed up placement ingestion without breaking multi-tenant isolation or audit requirements.',
          action:
            'Replaced chatty per-account inter-service REST calls with a database-driven bulk insert flow and tuned underlying MySQL queries and indexes.',
          result:
            'Throughput jumped 15× from 20 to 300 accounts/min, cutting 10,000-account import jobs from 5–6 hours to 45–50 minutes.',
        },
        {
          topic: 'Enterprise AI Assistant Proxy & MCP Integration',
          situation:
            'Debt collection agents needed quick account summaries and admins needed an easier way to author complex custom rules/configurations.',
          task: 'Integrate an AI assistant safely into the existing multi-tenant Finvi application.',
          action:
            'Built the backend mediator/proxy layer bridging the Finvi UI, Okta authentication, the agentic runtime, and custom MCP tools that expose domain context to the LLM.',
          result:
            'Enabled live AI-generated account summaries for agents and plain-English configuration generation for agency administrators.',
        },
      ],
    },
    {
      id: 'airbnb',
      client: 'Airbnb',
      title: 'Enterprise Provisioning Tool Migration & Jira Cloud Migration',
      timeframe: 'Late 2024 – Late 2025 (selected via client interview for high-priority migration)',
      domain: 'Workforce Automation & Enterprise Identity Provisioning',
      summary:
        'Migrated legacy Ruby on Rails vendor-agent provisioning services to Java/Dropwizard, automated scheduled offboarding on Kubernetes, managed rotational on-call with Datadog/PagerDuty, and stepped in to deliver a critical year-end Jira On-Prem to Jira Cloud migration.',
      architectureAndContributions: [
        'Migrated legacy Ruby on Rails provisioning services to Java using Dropwizard (and Zeus) with AWS SQS and Thrift.',
        'Automated permission-based onboarding, provisioning, and deprovisioning for vendor call-center agents across Okta, OneLogin, Google Workspace, LDAP, 1Password, and Slack.',
        'Built Kubernetes CronJobs for date-driven automatic offboarding (e.g., end-of-month scheduled deprovisioning) to enforce security compliance.',
        'Built Slack and email notification workflows for real-time provisioning status updates.',
        'Configured Datadog monitors and wired critical alerts to Slack and PagerDuty; monitored logs via Kibana and operated containerized workloads on Docker and Kubernetes.',
        'Participated in rotational late-night on-call incident response.',
        'Drafted into a separate time-critical year-end team to migrate an internal Airbnb integration from Jira On-Prem to Jira Cloud and resolve migration bugs.',
        'Adopted Claude Code for ~6 months starting mid-2025 to accelerate migration and maintenance velocity.',
      ],
      quantifiedImpact: [
        'Supported provisioning workflows for 25,000+ vendor agents and 1,000–2,000 active users.',
        'Eliminated manual deprovisioning gaps via automated Kubernetes scheduled offboarding.',
      ],
      techStack: [
        'Java',
        'Dropwizard',
        'Ruby on Rails (migrated from)',
        'AWS SQS',
        'Thrift',
        'Okta',
        'OneLogin',
        'Google Workspace',
        'LDAP',
        '1Password',
        'Docker',
        'Kubernetes',
        'Datadog',
        'Kibana',
        'PagerDuty',
        'Slack',
      ],
      starStories: [
        {
          topic: 'Production On-Call Recovery — Accidental Bulk Password Reset',
          situation:
            'During rotational late-night on-call after a recent release, a batch provisioning update (up to ~100 users per file) triggered an unvalidated AI-assisted code change that unexpectedly invoked password-reset logic, locking active call-center agents out of their machines.',
          task: 'Contain the outage immediately, stop further lockouts, and get impacted agents back online.',
          action:
            'Rolled back to the last stable build, paused deployments for the affected service, declared an incident, traced all batch jobs executed since the bad release, coordinated with supervisors, and guided impacted users to retrieve their new credentials from 1Password.',
          result:
            'Quickly halted the blast radius and restored agent access with clear incident documentation and follow-up.',
        },
      ],
    },
    {
      id: 'citrix',
      client: 'Citrix',
      title: 'Citrix Workspace Enterprise SaaS Integrations',
      timeframe: 'May 2019 – Early 2021 (~1 year on Citrix project)',
      domain: 'Enterprise SaaS / Workspace Integrations',
      summary:
        'Integrated third-party enterprise SaaS applications into Citrix Workspace using REST APIs, OAuth 2.0 SSO, and JavaScript, streamlining authentication and workflows across business tools.',
      architectureAndContributions: [
        'Integrated enterprise applications including Microsoft Outlook, Microsoft Teams, Jira, ServiceNow, Webex, Smartsheet, and Salesforce into Citrix Workspace.',
        'Implemented OAuth 2.0 authentication flows, token refresh handling, and API rate-limit management across platforms.',
        'Customized third-party REST API responses in JavaScript to fit Citrix Workspace microapp/integration contracts.',
        'Monitored logs using Splunk and managed source control via GitHub.',
      ],
      quantifiedImpact: [
        'Delivered 10+ third-party integrations and enterprise SSO across 6 core business platforms, reducing redundant user logins.',
      ],
      techStack: ['JavaScript', 'REST APIs', 'OAuth 2.0', 'Citrix Workspace', 'Splunk', 'GitHub'],
      starStories: [],
    },
  ],

  aiEngineeringJourney: {
    summary:
      'Active practitioner of AI-augmented software engineering since mid-2025, both in day-to-day SDLC acceleration (Claude Code, GitHub Copilot) and in building production AI integration layers (Okta + Agentic Runtime + MCP tools).',
    toolsAndFrameworks: [
      'GitHub Copilot',
      'Claude Code',
      'ChatGPT',
      'Model Context Protocol (MCP)',
      'LangChain & RAG (personal learning projects)',
    ],
    enterpriseMcpIntegrations: ['Jira', 'Confluence', 'Bitbucket', 'Oracle Database', 'Datadog'],
    customAgentsBuilt: [
      'Architect Agent',
      'Code Reviewer Agent',
      'Developer Agent',
      'QA Agent',
    ],
    personalAiProjects: [
      'AI Text Summarization Tool',
      'Chat-with-PDF Bot using RAG and LangChain',
      'This interactive AI Recruiter Assistant portfolio (multi-provider Cloudflare Worker proxy + strict grounding)',
    ],
    measuredImpact:
      '~20–30% reduction in time spent on development, code review, documentation, SQL optimization, and operational workflows.',
  },

  recognitionAndPerformance: {
    awards: [
      'Trailblazer Award — ATMECS 10th Anniversary celebration for outstanding technical ownership and leadership.',
      'Certificate of Recognition — Finvi leadership for significant engineering contributions and delivery excellence.',
      'Multiple client appreciation recognitions across Airbnb and Finvi for ownership and production support.',
    ],
    annualRatings: [
      { year: 2019, rating: 'Exceeds Expectations', evaluator: 'Lakshmikanth Thamizharasan' },
      { year: 2020, rating: 'Exceeds Expectations', evaluator: 'Lakshmikanth Thamizharasan' },
      { year: 2021, rating: 'Exceeds Expectations', evaluator: 'Varadharajan Veeraramasamy' },
      { year: 2022, rating: 'Exceptional Performance', evaluator: 'Ramachandra Murthy Neti' },
      { year: 2023, rating: 'Exceptional Performance', evaluator: 'Kranthi Kumar Birudharaju' },
      { year: 2024, rating: 'Exceptional Performance', evaluator: 'Kranthi Kumar Birudharaju' },
      { year: 2025, rating: 'Exceptional Performance', evaluator: 'Sridhar Balakrishnan' },
    ],
    featured2025Quote:
      '"Ranjith has done a phenomenal job towards service delivery... elevated himself to technical SME. In AirBnB, he cracked the stringent interview process and done a fantastic job consistently... One of the key dependable resources, delivered over and over again with a high degree of perfection." — Sridhar Balakrishnan (2025 Annual Review)',
    testimonialsSummary: [
      {
        author: 'Akhil Ojha (Engineering Leadership · Airbnb)',
        context: 'Leadership feedback',
        takeaway: '"Ranjith stands out as one of our true rockstars." Praised for fast trust, ownership, and independent delivery under pressure.',
      },
      {
        author: 'Fany Chen (Engineering Collaboration · Airbnb)',
        context: 'Engineering collaboration',
        takeaway: '"Ranjith has approached his responsibilities with a true owner\'s mindset." Praised for backend quality and reliability.',
      },
      {
        author: 'Sebastian (Peer · Airbnb)',
        context: 'Peer appreciation',
        takeaway: 'Thanked Ranjith for being key in migrating CCPAM to Odin and strong team collaboration.',
      },
      {
        author: 'Akhil (Staff Software Engineer)',
        context: 'Appreciation note',
        takeaway: 'Praised for going the extra mile to improve the CCPAM support request process.',
      },
    ],
    leadershipAndHiring: [
      'Conducted 50+ technical interview panels evaluating backend engineering candidates.',
      'Led 2 scrum teams (4 backend developers) and mentored junior engineers through code reviews and debugging.',
      'Strong cross-functional partner with Product Managers, QA, Infrastructure, Support, and client stakeholders.',
    ],
  },

  honestGapsAndFitGuidance: {
    strongestFitFor: [
      'Senior Java / Spring Boot / Dropwizard backend roles',
      'Microservices, multi-tenant SaaS, REST APIs, and asynchronous messaging (RabbitMQ, SQS)',
      'Enterprise third-party / identity / OAuth 2.0 integrations (Okta, OneLogin, Slack, Jira, etc.)',
      'Performance tuning (bulk ingestion pipelines, MySQL query/index optimization) and production observability/on-call (Datadog, Kibana, PagerDuty, Kubernetes)',
      'Teams adopting AI-assisted engineering workflows, MCP integrations, or backend AI proxy layers',
    ],
    honestGapsAndLimitations: [
      'Frontend/Mobile specialization: Worked with JavaScript for Citrix REST/OAuth integrations and built this portfolio, but is NOT a senior React/Angular/iOS/Android frontend specialist.',
      'ML Research / Model Training: Builds AI-integrated backend proxies, MCP tools, custom agents, and RAG/LangChain apps, but is NOT a data scientist or ML model-training researcher.',
      'Specific tech not evidenced in production: No production experience claimed in Go, Rust, Python-heavy backends, Kafka (used RabbitMQ & AWS SQS), Cassandra/MongoDB (used MySQL & Oracle), or Terraform.',
      'Notice period constraint: Cannot join immediately or in 15–30 days; minimum achievable notice period is 45 days (60 days official).',
      'Ongoing growth area: Actively sharpening competitive DSA, formal HLD/LLD system design, and advanced SQL optimization.',
    ],
  },

  strictPrivacyGuardrails: {
    neverDisclose: [
      'Current or expected CTC / salary figures or compensation history',
      'Home / street address',
      'Family details, marital status, or personal life information',
      'Government IDs, passport, PAN, Aadhaar, or visa status details',
      'Confidential or NDA-protected internal client source code, credentials, or unreleased proprietary internals',
    ],
  },
};
