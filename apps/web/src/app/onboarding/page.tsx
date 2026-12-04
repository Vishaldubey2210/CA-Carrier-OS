'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Compass,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Award,
  Layers,
  Save,
  Briefcase,
} from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { CAREER_DOMAINS, CareerDomain, getCareerDomainDefinition } from '@ca-career-os/shared';

const PROFESSIONAL_DOMAINS = CAREER_DOMAINS.map((d) => ({
  id: d.id,
  label: d.label,
  desc: d.description,
}));

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Remote (India / Global)'];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [successComplete, setSuccessComplete] = useState(false);

  const [formData, setFormData] = useState({
    primaryDomain: CareerDomain.ENGINEERING_TECH as string,
    experienceStage: 'EARLY_CAREER' as 'STUDENT_INTERN' | 'EARLY_CAREER' | 'MID_LEVEL' | 'SENIOR_LEAD',
    headlineRole: '',
    degree: '',
    phone: '',
    linkedinUrl: '',
    githubUrl: '',
    portfolioUrl: '',
    credentialOrPortfolio: '',
    selectedSkills: [] as string[],
    customSkillInput: '',
    projects: [{ title: '', description: '', skills: '', url: '' }] as Array<{
      title: string;
      description: string;
      skills: string;
      url: string;
    }>,
    targetCities: ['Bengaluru'] as string[],
    targetSalaryMin: 12,
    targetSalaryMax: 24,
    summary: '',
  });

  const domainSkills = getCareerDomainDefinition(formData.primaryDomain).coreSkills;

  const toggleSkill = (skill: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedSkills: prev.selectedSkills.includes(skill)
        ? prev.selectedSkills.filter((s) => s !== skill)
        : [...prev.selectedSkills, skill],
    }));
  };

  const toggleCity = (city: string) => {
    setFormData((prev) => ({
      ...prev,
      targetCities: prev.targetCities.includes(city)
        ? prev.targetCities.filter((c) => c !== city)
        : [...prev.targetCities, city],
    }));
  };

  const completionPct = Math.min(
    100,
    (formData.primaryDomain ? 25 : 0) +
      (formData.headlineRole.trim() ? 20 : 0) +
      (formData.selectedSkills.length > 0 ? 30 : 0) +
      (formData.targetCities.length > 0 ? 15 : 0) +
      (formData.summary.trim() ? 10 : 0)
  );

  const handleSaveProfile = async (finish = false) => {
    setIsSaving(true);
    setSaveError(null);
    const cleanProjects = formData.projects.filter((p) => p.title.trim().length > 0);
    const payload = {
      primaryDomain: formData.primaryDomain,
      headlineRole: formData.headlineRole || undefined,
      degree: formData.degree || undefined,
      phone: formData.phone || undefined,
      linkedinUrl: formData.linkedinUrl || undefined,
      githubUrl: formData.githubUrl || undefined,
      portfolioUrl: formData.portfolioUrl || formData.credentialOrPortfolio || undefined,
      projects: cleanProjects,
      caFinalStatus: formData.experienceStage === 'SENIOR_LEAD' ? 'QUALIFIED' : 'FINALIST',
      icaiMembershipNo: formData.credentialOrPortfolio || undefined,
      articleshipAreas: formData.selectedSkills,
      softwareProficiencies: formData.selectedSkills,
      preferredPathways: [formData.primaryDomain === 'FINANCE_CA' ? 'FPA' : 'CONSULTING'],
      targetCities: formData.targetCities,
      targetSalaryMin: (Number(formData.targetSalaryMin) || 10) * 100000,
      targetSalaryMax: (Number(formData.targetSalaryMax) || 20) * 100000,
      summary:
        formData.summary ||
        `${formData.headlineRole || 'Professional'} in ${formData.primaryDomain} targeting ${formData.targetCities.join(', ')}`,
    };
    try {
      await apiClient.post('/career/profile', payload);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ezapply_user_profile', JSON.stringify(payload));
      }
      if (finish) setSuccessComplete(true);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save career profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (successComplete) {
    return (
      <div className="max-w-[680px] mx-auto my-12 px-4 text-center">
        <div className="glass-card rounded-xl p-10">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 size={34} />
          </div>
          <h1 className="text-[24px] font-extrabold text-[#09090B] mb-2">
            EZapply Profile Activated
          </h1>
          <p className="text-[14px] text-neutral-600 leading-relaxed mb-7">
            Your multi-domain preferences, skills, and target compensation have been saved. Explore curated opportunities or tailor your next pitch.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#09090B] text-white text-[13.5px] font-semibold no-underline"
            >
              <Briefcase size={15} />
              <span>Explore Matching Jobs</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              href="/resumes"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-neutral-300 bg-white text-black text-[13.5px] font-semibold no-underline"
            >
              <span>Open Resume Studio</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[880px] mx-auto w-full py-4 px-2 sm:px-4 text-black">
      {/* Header Progress */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
            EZapply Career Profile Setup • Step {currentStep} of 3
          </span>
          <span className="text-[12.5px] font-bold text-black tabular-nums">
            Profile Completeness: {completionPct}%
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-neutral-200 overflow-hidden">
          <div
            className="h-full bg-[#09090B] transition-all duration-300"
            style={{ width: `${(currentStep / 3) * 100}%` }}
          />
        </div>
      </div>

      <div className="glass-card rounded-xl p-6 sm:p-8">
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Compass size={22} />
              <div>
                <h1 className="text-[20px] font-extrabold text-[#09090B] m-0">Choose Your Domain &amp; Stage</h1>
                <p className="text-[13px] text-neutral-600 m-0">
                  EZapply adapts jobs, resume keywords, and cold outreach templates to your exact profession.
                </p>
              </div>
            </div>

            <div>
              <label className="text-[12px] font-bold text-neutral-700 block mb-2">Primary Professional Domain</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PROFESSIONAL_DOMAINS.map((dom) => {
                  const active = formData.primaryDomain === dom.id;
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, primaryDomain: dom.id, selectedSkills: [] })}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        active ? 'bg-[#09090B] text-white border-[#09090B]' : 'bg-white text-black border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <div className="text-[13.5px] font-bold">{dom.label}</div>
                      <div className={`text-[11.5px] mt-0.5 ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        {dom.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[12px] font-bold text-neutral-700 block mb-2">Experience Level</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'STUDENT_INTERN', label: 'Student / Intern / Article' },
                  { id: 'EARLY_CAREER', label: 'Early Career (0–2 yrs)' },
                  { id: 'MID_LEVEL', label: 'Mid-Level (2–5 yrs)' },
                  { id: 'SENIOR_LEAD', label: 'Senior / Lead (5+ yrs)' },
                ].map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, experienceStage: lvl.id as any })}
                    className={`p-2.5 rounded-lg border text-[12px] font-semibold cursor-pointer ${
                      formData.experienceStage === lvl.id
                        ? 'bg-[#09090B] text-white border-[#09090B]'
                        : 'bg-white text-neutral-700 border-neutral-200'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Award size={22} />
              <div>
                <h1 className="text-[20px] font-extrabold text-[#09090B] m-0">Core Skills &amp; Credentials</h1>
                <p className="text-[13px] text-neutral-600 m-0">
                  Highlight your strongest skills so EZapply surfaces your highest-fit opportunities.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">Target Job Title</label>
                <input
                  type="text"
                  value={formData.headlineRole}
                  onChange={(e) => setFormData({ ...formData, headlineRole: e.target.value })}
                  placeholder="e.g. Software Engineer / Legal Associate / MBA Analyst"
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">Highest Degree / Qualification</label>
                <input
                  type="text"
                  value={formData.degree}
                  onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                  placeholder="e.g. B.Tech CSE / LLB / LLM / MBA / BBA / CA"
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">Phone Number (For Autofill)</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">LinkedIn Profile URL</label>
                <input
                  type="url"
                  value={formData.linkedinUrl}
                  onChange={(e) => setFormData({ ...formData, linkedinUrl: e.target.value })}
                  placeholder="https://linkedin.com/in/yourname"
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">GitHub / Portfolio URL</label>
                <input
                  type="url"
                  value={formData.githubUrl}
                  onChange={(e) => setFormData({ ...formData, githubUrl: e.target.value })}
                  placeholder="https://github.com/yourname"
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">
                  Personal Website or License / Reg No. (Optional)
                </label>
                <input
                  type="text"
                  value={formData.credentialOrPortfolio}
                  onChange={(e) => setFormData({ ...formData, credentialOrPortfolio: e.target.value })}
                  placeholder="https://yoursite.dev or Bar / ICAI / Medical Reg No."
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
            </div>

            <div>
              <label className="text-[12px] font-bold text-neutral-700 block mb-2">
                Select Core Skills ({formData.selectedSkills.length} selected)
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                {domainSkills.map((skill) => {
                  const selected = formData.selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`px-3 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer transition-all ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {skill}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.customSkillInput}
                  onChange={(e) => setFormData({ ...formData, customSkillInput: e.target.value })}
                  placeholder="Add custom skill (e.g. Constitutional Law, SAP, Rust)..."
                  className="flex-1 px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = formData.customSkillInput.trim();
                    if (val && !formData.selectedSkills.includes(val)) {
                      setFormData((p) => ({
                        ...p,
                        selectedSkills: [...p.selectedSkills, val],
                        customSkillInput: '',
                      }));
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#09090B] text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  Add Skill
                </button>
              </div>
            </div>

            {/* Projects Section */}
            <div className="pt-2 border-t border-neutral-200">
              <div className="flex items-center justify-between mb-2">
                <label className="text-[12px] font-bold text-neutral-700">Key Projects / Case Studies (Synced to Extension)</label>
                <button
                  type="button"
                  onClick={() =>
                    setFormData((p) => ({
                      ...p,
                      projects: [...p.projects, { title: '', description: '', skills: '', url: '' }],
                    }))
                  }
                  className="text-[12px] font-semibold text-black underline cursor-pointer"
                >
                  + Add Another Project
                </button>
              </div>
              <div className="space-y-3">
                {formData.projects.map((proj, idx) => (
                  <div key={idx} className="p-3.5 rounded-lg border border-neutral-200 bg-white/70 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => {
                          const next = [...formData.projects];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setFormData({ ...formData, projects: next });
                        }}
                        placeholder="Project / Case Title"
                        className="px-3 py-1.5 text-[12.5px] glass-input rounded-lg text-black"
                      />
                      <input
                        type="text"
                        value={proj.url}
                        onChange={(e) => {
                          const next = [...formData.projects];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setFormData({ ...formData, projects: next });
                        }}
                        placeholder="Project Link / Repo URL (optional)"
                        className="px-3 py-1.5 text-[12.5px] glass-input rounded-lg text-black"
                      />
                    </div>
                    <input
                      type="text"
                      value={proj.skills}
                      onChange={(e) => {
                        const next = [...formData.projects];
                        next[idx] = { ...next[idx], skills: e.target.value };
                        setFormData({ ...formData, projects: next });
                      }}
                      placeholder="Tools / Skills used (e.g. React, Python, Contract Law, Financial Modeling)"
                      className="w-full px-3 py-1.5 text-[12.5px] glass-input rounded-lg text-black"
                    />
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) => {
                        const next = [...formData.projects];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setFormData({ ...formData, projects: next });
                      }}
                      placeholder="Brief 1-2 line impact summary..."
                      className="w-full px-3 py-1.5 text-[12.5px] glass-input rounded-lg text-black"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Layers size={22} />
              <div>
                <h1 className="text-[20px] font-extrabold text-[#09090B] m-0">Target Locations &amp; Compensation</h1>
                <p className="text-[13px] text-neutral-600 m-0">
                  Set preferred cities, remote options, and expected CTC band.
                </p>
              </div>
            </div>

            <div>
              <label className="text-[12px] font-bold text-neutral-700 block mb-2">Preferred Cities / Work Mode</label>
              <div className="flex flex-wrap gap-2">
                {CITIES.map((city) => {
                  const selected = formData.targetCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleCity(city)}
                      className={`px-3 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
                        selected
                          ? 'bg-[#09090B] text-white border-[#09090B]'
                          : 'bg-white text-neutral-700 border-neutral-200'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">Min Expected CTC (INR Lakhs)</label>
                <input
                  type="number"
                  value={formData.targetSalaryMin}
                  onChange={(e) => setFormData({ ...formData, targetSalaryMin: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
              <div>
                <label className="text-[12px] font-bold text-neutral-700 block mb-1">Target CTC Ceiling (INR Lakhs)</label>
                <input
                  type="number"
                  value={formData.targetSalaryMax}
                  onChange={(e) => setFormData({ ...formData, targetSalaryMax: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-[13px] glass-input rounded-lg text-black"
                />
              </div>
            </div>

            <div>
              <label className="text-[12px] font-bold text-neutral-700 block mb-1">Short Career Summary (Optional)</label>
              <textarea
                rows={3}
                value={formData.summary}
                onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                placeholder="Briefly summarize your experience and what kind of team/role you are looking for next..."
                className="w-full p-3 text-[13px] glass-input rounded-lg text-black"
              />
            </div>
          </div>
        )}

        {saveError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
            {saveError}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex justify-between items-center mt-8 pt-5 border-t border-neutral-200">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => s - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 bg-white text-[13px] font-semibold text-black cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Previous</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="text-[13px] font-semibold text-neutral-500 hover:text-black cursor-pointer"
            >
              Skip for now
            </button>
          )}

          {currentStep < 3 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#09090B] text-white text-[13px] font-semibold cursor-pointer hover:bg-neutral-800"
            >
              <span>Continue</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSaveProfile(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 text-white text-[13px] font-semibold cursor-pointer hover:bg-emerald-700 disabled:opacity-60"
            >
              <Save size={14} />
              <span>{isSaving ? 'Saving Profile...' : 'Complete EZapply Setup'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
