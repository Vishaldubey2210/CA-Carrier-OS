function setNativeValue(el, value) {
  if (!value) return false;
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor && descriptor.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function getFieldHint(el) {
  const parts = [
    el.name || '',
    el.id || '',
    el.placeholder || '',
    el.getAttribute('aria-label') || '',
    el.getAttribute('autocomplete') || '',
  ];
  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (label) parts.push(label.textContent || '');
  }
  const parentLabel = el.closest('label');
  if (parentLabel) parts.push(parentLabel.textContent || '');
  return parts.join(' ').toLowerCase();
}

function autofillPage(profile) {
  const inputs = Array.from(document.querySelectorAll('input, textarea'));
  let filledCount = 0;

  const projectsText = (profile.projects || [])
    .map((p) => `${p.title}${p.skills ? ` (${p.skills})` : ''}${p.description ? `: ${p.description}` : ''}${p.url ? ` [${p.url}]` : ''}`)
    .join('\n');

  const skillsText = (profile.skills || []).join(', ');

  for (const el of inputs) {
    if (el.disabled || el.readOnly || el.type === 'hidden' || el.type === 'file' || el.type === 'submit' || el.type === 'button') {
      continue;
    }

    const hint = getFieldHint(el);
    let valueToSet = null;

    if (/first[\s_-]*name|given[\s_-]*name|fname/.test(hint)) {
      valueToSet = profile.firstName;
    } else if (/last[\s_-]*name|family[\s_-]*name|surname|lname/.test(hint)) {
      valueToSet = profile.lastName;
    } else if (/full[\s_-]*name|your[\s_-]*name|candidate[\s_-]*name|\bname\b/.test(hint) && !/company|firm|project/.test(hint)) {
      valueToSet = profile.fullName;
    } else if (/e-?mail/.test(hint) || el.type === 'email') {
      valueToSet = profile.email;
    } else if (/phone|mobile|tel|contact/.test(hint) || el.type === 'tel') {
      valueToSet = profile.phone;
    } else if (/linkedin/.test(hint)) {
      valueToSet = profile.linkedinUrl;
    } else if (/github/.test(hint)) {
      valueToSet = profile.githubUrl;
    } else if (/portfolio|website|personal[\s_-]*site|url/.test(hint)) {
      valueToSet = profile.portfolioUrl || profile.githubUrl || profile.linkedinUrl;
    } else if (/city|location|address/.test(hint)) {
      valueToSet = profile.city;
    } else if (/degree|qualification|education|university/.test(hint)) {
      valueToSet = profile.degree;
    } else if (/current[\s_-]*title|headline|role|position/.test(hint)) {
      valueToSet = profile.headlineRole;
    } else if (/skill|tech[\s_-]*stack|competenc/.test(hint)) {
      valueToSet = skillsText;
    } else if (/project|case[\s_-]*stud/.test(hint)) {
      valueToSet = projectsText;
    } else if (el.tagName === 'TEXTAREA' && /summary|about|cover|bio|why|introduce/.test(hint)) {
      valueToSet = [profile.summary, projectsText ? `\nKey Projects:\n${projectsText}` : ''].filter(Boolean).join('\n');
    }

    if (valueToSet && setNativeValue(el, valueToSet)) {
      filledCount++;
    }
  }

  return filledCount;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'EZAPPLY_AUTOFILL' && message.profile) {
    const filledCount = autofillPage(message.profile);
    sendResponse({ ok: true, filledCount });
  }
});

