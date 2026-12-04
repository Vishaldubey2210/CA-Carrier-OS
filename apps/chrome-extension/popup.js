const apiUrlEl = document.getElementById('apiUrl');
const emailEl = document.getElementById('loginEmail');
const passEl = document.getElementById('loginPassword');
const syncBtn = document.getElementById('syncBtn');
const refreshBtn = document.getElementById('refreshBtn');
const autofillBtn = document.getElementById('autofillBtn');
const statusBadge = document.getElementById('statusBadge');
const syncMsg = document.getElementById('syncMsg');
const autofillResult = document.getElementById('autofillResult');
const profilePreview = document.getElementById('profilePreview');

function renderProfile(profile) {
  if (!profile) {
    profilePreview.classList.add('hidden');
    autofillBtn.disabled = true;
    statusBadge.textContent = 'Not Synced';
    statusBadge.className = 'badge badge-idle';
    return;
  }

  profilePreview.classList.remove('hidden');
  autofillBtn.disabled = false;
  statusBadge.textContent = 'Synced';
  statusBadge.className = 'badge badge-ok';

  document.getElementById('pName').textContent = profile.fullName || '-';
  document.getElementById('pEmail').textContent = profile.email || '-';
  document.getElementById('pDomain').textContent = profile.primaryDomain || 'Universal';
  document.getElementById('pRole').textContent = profile.headlineRole || '-';
  document.getElementById('pSkills').textContent = (profile.skills || []).slice(0, 5).join(', ') || '-';
  document.getElementById('pProjects').textContent = `${(profile.projects || []).length} saved`;
}

async function fetchAndStoreProfile(baseUrl, token) {
  const [meRes, profRes] = await Promise.all([
    fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json()),
    fetch(`${baseUrl}/api/v1/career/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json()),
  ]);

  const user = meRes?.data || {};
  const prof = profRes?.data || {};
  const skillNames = Array.isArray(prof.softwareProficiencies) && prof.softwareProficiencies.length > 0
    ? prof.softwareProficiencies
    : Array.isArray(prof.articleshipAreas)
    ? prof.articleshipAreas
    : [];

  const mergedProfile = {
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Candidate',
    email: user.email || '',
    phone: prof.phone || '',
    primaryDomain: prof.primaryDomain || 'ENGINEERING_TECH',
    headlineRole: prof.headlineRole || '',
    degree: prof.degree || '',
    city: (prof.targetCities && prof.targetCities[0]) || '',
    linkedinUrl: prof.linkedinUrl || '',
    githubUrl: prof.githubUrl || '',
    portfolioUrl: prof.portfolioUrl || prof.icaiMembershipNo || '',
    skills: skillNames,
    projects: Array.isArray(prof.projects) ? prof.projects : [],
    summary: prof.summary || '',
    syncedAt: new Date().toISOString(),
  };

  await chrome.storage.local.set({ ezapplyProfile: mergedProfile, ezapplyToken: token, ezapplyApiUrl: baseUrl });
  renderProfile(mergedProfile);
  return mergedProfile;
}

syncBtn.addEventListener('click', async () => {
  const baseUrl = (apiUrlEl.value || 'http://localhost:4000').replace(/\/+$/, '');
  const email = emailEl.value.trim();
  const password = passEl.value;
  if (!email || !password) {
    syncMsg.textContent = 'Enter email and password.';
    return;
  }

  syncMsg.textContent = 'Signing in & syncing...';
  try {
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const loginJson = await loginRes.json();
    const token = loginJson?.data?.accessToken || loginJson?.accessToken;
    if (!loginRes.ok || !token) {
      throw new Error(loginJson?.message || 'Login failed');
    }

    await fetchAndStoreProfile(baseUrl, token);
    syncMsg.textContent = 'Profile synced! Ready for 1-click autofill.';
  } catch (err) {
    syncMsg.textContent = `Sync failed: ${err.message}`;
  }
});

refreshBtn.addEventListener('click', async () => {
  const stored = await chrome.storage.local.get(['ezapplyToken', 'ezapplyApiUrl']);
  if (!stored.ezapplyToken) {
    syncMsg.textContent = 'Sign in first to refresh your profile.';
    return;
  }
  syncMsg.textContent = 'Refreshing...';
  try {
    await fetchAndStoreProfile(stored.ezapplyApiUrl || 'http://localhost:4000', stored.ezapplyToken);
    syncMsg.textContent = 'Profile refreshed from EZapply.';
  } catch (err) {
    syncMsg.textContent = `Refresh failed: ${err.message}`;
  }
});

autofillBtn.addEventListener('click', async () => {
  const { ezapplyProfile } = await chrome.storage.local.get(['ezapplyProfile']);
  if (!ezapplyProfile) {
    autofillResult.textContent = 'No synced profile found.';
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['content.js'],
  });

  chrome.tabs.sendMessage(tab.id, { type: 'EZAPPLY_AUTOFILL', profile: ezapplyProfile }, (response) => {
    if (chrome.runtime.lastError) {
      autofillResult.textContent = 'Could not access this page.';
      return;
    }
    const count = response?.filledCount || 0;
    autofillResult.textContent = count > 0
      ? `Filled ${count} field(s) on this page!`
      : 'No matching form inputs detected on this page.';
  });
});

// Load saved state on popup open
chrome.storage.local.get(['ezapplyProfile', 'ezapplyApiUrl']).then((res) => {
  if (res.ezapplyApiUrl) apiUrlEl.value = res.ezapplyApiUrl;
  if (res.ezapplyProfile) renderProfile(res.ezapplyProfile);
});

