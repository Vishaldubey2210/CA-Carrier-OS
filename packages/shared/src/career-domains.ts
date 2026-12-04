export enum CareerDomain {
  ENGINEERING_TECH = 'ENGINEERING_TECH',
  FINANCE_CA = 'FINANCE_CA',
  LAW_POLICY = 'LAW_POLICY',
  BUSINESS_MANAGEMENT = 'BUSINESS_MANAGEMENT',
  HEALTHCARE_LIFE_SCIENCES = 'HEALTHCARE_LIFE_SCIENCES',
  DESIGN_MEDIA = 'DESIGN_MEDIA',
  SCIENCE_ACADEMIA = 'SCIENCE_ACADEMIA',
  PUBLIC_SECTOR_GLOBAL = 'PUBLIC_SECTOR_GLOBAL',
}

export interface CareerDomainDefinition {
  id: CareerDomain;
  label: string;
  shortLabel: string;
  degreesAndCredentials: string[];
  sampleRoles: string[];
  coreSkills: string[];
  description: string;
}

export const CAREER_DOMAINS: CareerDomainDefinition[] = [
  {
    id: CareerDomain.ENGINEERING_TECH,
    label: 'Engineering & Technology',
    shortLabel: 'Engineering & Tech',
    degreesAndCredentials: ['B.Tech', 'B.E.', 'M.Tech', 'MCA', 'B.Sc CS', 'Cloud / Security Certs'],
    sampleRoles: ['Software Engineer', 'AI / ML Engineer', 'Data Engineer', 'DevOps / SRE', 'Mechanical / Civil / Electrical Engineer'],
    coreSkills: ['TypeScript', 'Python', 'System Design', 'Cloud (AWS/GCP)', 'SQL', 'AI / LLM Engineering', 'CAD / Embedded'],
    description: 'Software, AI/ML, data, cloud, cybersecurity, and core engineering disciplines.',
  },
  {
    id: CareerDomain.LAW_POLICY,
    label: 'Law, Legal & Policy',
    shortLabel: 'Law (LLB / LLM)',
    degreesAndCredentials: ['LLB', 'BA LLB', 'BBA LLB', 'LLM', 'Bar Council Enrollment', 'CS'],
    sampleRoles: ['Corporate Counsel', 'Litigation Associate', 'M&A Legal Associate', 'IPR Attorney', 'Regulatory & Policy Analyst'],
    coreSkills: ['Contract Drafting', 'M&A Due Diligence', 'Corporate Governance', 'Dispute Resolution', 'IPR & Tech Law', 'Legal Research'],
    description: 'Law firms, in-house corporate legal, litigation, policy think tanks, and compliance.',
  },
  {
    id: CareerDomain.BUSINESS_MANAGEMENT,
    label: 'Business, Management & Consulting',
    shortLabel: 'BBA / MBA & Consulting',
    degreesAndCredentials: ['BBA', 'MBA', 'PGDM', 'BMS', 'PMP', 'Six Sigma'],
    sampleRoles: ['Management Consultant', 'Product Manager', 'Business Analyst', 'Operations Lead', 'Growth & Marketing Manager', 'HRBP'],
    coreSkills: ['Strategy & Market Sizing', 'Product Roadmapping', 'P&L Management', 'SQL & Analytics', 'GTM & B2B Sales', 'Stakeholder Ops'],
    description: 'Management consulting, product management, strategy, marketing, sales, and HR.',
  },
  {
    id: CareerDomain.FINANCE_CA,
    label: 'Finance, Accounting & CA',
    shortLabel: 'Finance & CA',
    degreesAndCredentials: ['CA', 'CA Articleship', 'CFA', 'CPA', 'ACCA', 'B.Com / M.Com'],
    sampleRoles: ['Investment Banking Analyst', 'FP&A Manager', 'Statutory Auditor', 'Tax & Transfer Pricing', 'CA Article / Industrial Trainee'],
    coreSkills: ['Financial Modeling', 'Valuation & M&A', 'IFRS / Ind AS', 'Audit & Assurance', 'Direct & Indirect Tax', 'Corporate Treasury'],
    description: 'Investment banking, corporate finance, FP&A, accounting, and Chartered Accountancy.',
  },
  {
    id: CareerDomain.HEALTHCARE_LIFE_SCIENCES,
    label: 'Healthcare & Life Sciences',
    shortLabel: 'Healthcare & Bio',
    degreesAndCredentials: ['MBBS', 'MD / MS', 'B.Pharm / M.Pharm', 'BDS', 'B.Sc Nursing', 'MPH'],
    sampleRoles: ['Clinical Research Associate', 'Medical Officer', 'Pharmacovigilance Specialist', 'Biotech Analyst', 'Hospital Operations Manager'],
    coreSkills: ['Clinical Trials (GCP)', 'Pharmacovigilance', 'Regulatory Affairs', 'Biostatistics', 'Patient Care Ops', 'Health Informatics'],
    description: 'Clinical medicine, pharmaceuticals, biotechnology, medical devices, and public health.',
  },
  {
    id: CareerDomain.DESIGN_MEDIA,
    label: 'Design, Media & Architecture',
    shortLabel: 'Design & Media',
    degreesAndCredentials: ['B.Des', 'M.Des', 'B.Arch', 'BMM', 'Mass Comm'],
    sampleRoles: ['Product / UI-UX Designer', 'Brand Designer', 'Architect', 'Content Strategist', 'Journalist / Producer'],
    coreSkills: ['Figma & Design Systems', 'User Research', 'Prototyping', 'BIM / AutoCAD', 'Editorial Storytelling', 'Motion & Visual Craft'],
    description: 'Digital product design, architecture, brand systems, journalism, and media production.',
  },
  {
    id: CareerDomain.SCIENCE_ACADEMIA,
    label: 'Science, Research & Education',
    shortLabel: 'Science & Academia',
    degreesAndCredentials: ['B.Sc', 'M.Sc', 'Ph.D.', 'B.Ed', 'NET / GATE'],
    sampleRoles: ['Research Scientist', 'Quantitative Researcher', 'University Lecturer', 'Lab & Materials Specialist', 'Curriculum Lead'],
    coreSkills: ['Experimental Design', 'Peer-Reviewed Publishing', 'R / Python Scientific Stack', 'Grant Writing', 'Pedagogy', 'Statistical Analysis'],
    description: 'Pure sciences, R&D labs, higher education, quantitative research, and EdTech.',
  },
  {
    id: CareerDomain.PUBLIC_SECTOR_GLOBAL,
    label: 'Government, PSU & Global NGOs',
    shortLabel: 'Govt, PSU & NGOs',
    degreesAndCredentials: ['UPSC / State PSC', 'MPP / MPA', 'Social Work (MSW)', 'International Relations'],
    sampleRoles: ['Public Policy Fellow', 'UN / NGO Program Officer', 'PSU Management Trainee', 'Development Economist', 'ESG & Climate Specialist'],
    coreSkills: ['Policy Evaluation', 'Program Management', 'ESG & Sustainability', 'Public Finance', 'Grant & Impact Reporting'],
    description: 'Public administration, PSUs, United Nations, climate organizations, and social impact.',
  },
];

export function inferCareerDomainFromText(text: string, opportunityType?: string): CareerDomain {
  const lower = (text || '').toLowerCase();
  if (
    opportunityType === 'ARTICLESHIP' ||
    opportunityType === 'INDUSTRIAL_TRAINING' ||
    opportunityType === 'CA_FRESHER' ||
    opportunityType === 'QUALIFIED_CA'
  ) {
    return CareerDomain.FINANCE_CA;
  }
  if (/\b(llb|llm|legal|advocate|counsel|attorney|litigation|law firm|contract|compliance|ipr|paralegal)\b/.test(lower)) {
    return CareerDomain.LAW_POLICY;
  }
  if (/\b(software|engineer|developer|devops|cloud|kubernetes|react|node|python|java|golang|rust|ai|ml|machine learning|data scientist|cybersecurity|backend|frontend|full stack)\b/.test(lower)) {
    return CareerDomain.ENGINEERING_TECH;
  }
  if (/\b(mba|bba|consultant|consulting|strategy|product manager|marketing|sales|business analyst|operations|human resources|hrbp|supply chain)\b/.test(lower)) {
    return CareerDomain.BUSINESS_MANAGEMENT;
  }
  if (/\b(mbbs|doctor|medical|pharma|clinical|biotech|nurse|healthcare|hospital|pharmacovigilance)\b/.test(lower)) {
    return CareerDomain.HEALTHCARE_LIFE_SCIENCES;
  }
  if (/\b(ui\/ux|ux|ui designer|product designer|graphic|architect|b\.arch|journalist|editor|media|creative director)\b/.test(lower)) {
    return CareerDomain.DESIGN_MEDIA;
  }
  if (/\b(phd|researcher|scientist|professor|lecturer|biology|chemistry|physics|academia|faculty)\b/.test(lower)) {
    return CareerDomain.SCIENCE_ACADEMIA;
  }
  if (/\b(un|united nations|ngo|reliefweb|government|govt|public policy|psu|climate|sustainability)\b/.test(lower)) {
    return CareerDomain.PUBLIC_SECTOR_GLOBAL;
  }
  if (/\b(chartered accountant|articleship|icai|audit|tax|gst|finance|investment banking|fp&a|accounting|cpa|cfa|treasury)\b/.test(lower)) {
    return CareerDomain.FINANCE_CA;
  }
  return CareerDomain.BUSINESS_MANAGEMENT;
}

export function getCareerDomainDefinition(domain: CareerDomain | string): CareerDomainDefinition {
  return (
    CAREER_DOMAINS.find((d) => d.id === domain) ||
    CAREER_DOMAINS[0]
  );
}

