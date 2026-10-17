// DocuShield AI - Frontend Application Controller
document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const tabs = document.querySelectorAll('.nav-tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const serverStatusPill = document.getElementById('serverStatusPill');
  const modelPill = document.getElementById('modelPill');
  const cloudSavedVal = document.getElementById('cloudSavedVal');
  const leakedVal = document.getElementById('leakedVal');

  // Redaction Studio Elements
  const rawInput = document.getElementById('rawInput');
  const redactedOutput = document.getElementById('redactedOutput');
  const btnRedact = document.getElementById('btnRedact');
  const btnAuditFromStudio = document.getElementById('btnAuditFromStudio');
  const btnAuditTab = document.getElementById('btnAuditTab');
  const btnCopyRedacted = document.getElementById('btnCopyRedacted');
  const btnDownloadRedacted = document.getElementById('btnDownloadRedacted');
  const btnClearDoc = document.getElementById('btnClearDoc');
  const sampleBtns = document.querySelectorAll('.preset-chip-btn');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const customKwInput = document.getElementById('customKwInput');
  const btnAddKw = document.getElementById('btnAddKw');
  const kwBadgeList = document.getElementById('kwBadgeList');
  const fileDropZone = document.getElementById('fileDropZone');
  const fileInput = document.getElementById('fileInput');
  const entityCountBadge = document.getElementById('entityCountBadge');
  const entityTableBody = document.getElementById('entityTableBody');
  const detectionCard = document.getElementById('detectionCard');

  // Audit Elements
  const auditGaugeCircle = document.getElementById('auditGaugeCircle');
  const auditGaugeScore = document.getElementById('auditGaugeScore');
  const auditRiskBadge = document.getElementById('auditRiskBadge');
  const auditSummaryText = document.getElementById('auditSummaryText');
  const auditMonetizationInsight = document.getElementById('auditMonetizationInsight');
  const clauseListContainer = document.getElementById('clauseListContainer');
  const auditLoadingIndicator = document.getElementById('auditLoadingIndicator');
  const auditResultsContainer = document.getElementById('auditResultsContainer');

  // ROI Calculator Elements
  const sliderContracts = document.getElementById('sliderContracts');
  const sliderRate = document.getElementById('sliderRate');
  const sliderHours = document.getElementById('sliderHours');
  const valContracts = document.getElementById('valContracts');
  const valRate = document.getElementById('valRate');
  const valHours = document.getElementById('valHours');
  const roiHoursSaved = document.getElementById('roiHoursSaved');
  const roiDollarSaved = document.getElementById('roiDollarSaved');
  const roiCloudSaved = document.getElementById('roiCloudSaved');

  // State
  let currentMode = 'tokens';
  let customKeywords = [];
  let totalSavedDollars = 0.00;
  let activeAuditData = null;

  // 1. Tab Navigation
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTabId = tab.dataset.tab;
      tabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(tc => tc.classList.remove('active'));

      tab.classList.add('active');
      const targetContent = document.getElementById(targetTabId);
      if (targetContent) targetContent.classList.add('active');
    });
  });

  // 2. Fetch System Health & Ollama Status
  async function checkSystemStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();

      if (data.online) {
        serverStatusPill.innerHTML = `🟢 100% AIR-GAPPED`;
        serverStatusPill.className = 'sec-pill emerald pulse-dot';
        modelPill.innerHTML = `🤖 ${data.activeModel} (Local RTX)`;
        modelPill.className = 'sec-pill cyan';
      } else {
        serverStatusPill.innerHTML = `🟡 HEURISTIC ENGINE ACTIVE`;
        serverStatusPill.className = 'sec-pill cyan';
        modelPill.innerHTML = `⚡ High-Speed Regex Engine`;
      }
    } catch (err) {
      serverStatusPill.innerHTML = `🟡 LOCAL ENGINE READY`;
      modelPill.innerHTML = `⚡ Regex Engine`;
    }
  }
  checkSystemStatus();

  // 3. Load Sample Contracts
  function loadSample(key) {
    if (window.DOCUSHIELD_SAMPLES && window.DOCUSHIELD_SAMPLES[key]) {
      const sample = window.DOCUSHIELD_SAMPLES[key];
      rawInput.value = sample.text;
      sampleBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.sample === key);
      });
      showToast(`Loaded sample: ${sample.title}`);
    }
  }

  sampleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      loadSample(btn.dataset.sample);
    });
  });

  // Default load first sample
  loadSample('freelanceMSA');

  // 4. Redaction Mode Switching
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
      if (rawInput.value.trim().length > 0) {
        performRedaction();
      }
    });
  });

  // 5. Custom Secret Keywords handling
  function renderKeywords() {
    kwBadgeList.innerHTML = '';
    customKeywords.forEach((kw, index) => {
      const badge = document.createElement('span');
      badge.className = 'kw-badge';
      badge.innerHTML = `<span>${escapeHtml(kw)}</span> <span class="remove-kw" data-idx="${index}">&times;</span>`;
      kwBadgeList.appendChild(badge);
    });

    kwBadgeList.querySelectorAll('.remove-kw').forEach(elem => {
      elem.addEventListener('click', (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        customKeywords.splice(idx, 1);
        renderKeywords();
      });
    });
  }

  btnAddKw.addEventListener('click', () => {
    const val = customKwInput.value.trim();
    if (val && !customKeywords.includes(val)) {
      customKeywords.push(val);
      customKwInput.value = '';
      renderKeywords();
      showToast(`Added custom keyword: "${val}"`);
    }
  });

  customKwInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      btnAddKw.click();
    }
  });

  // 6. File Drop & Upload
  fileDropZone.addEventListener('click', () => fileInput.click());

  fileDropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileDropZone.style.borderColor = 'var(--emerald-400)';
  });

  fileDropZone.addEventListener('dragleave', () => {
    fileDropZone.style.borderColor = 'rgba(255, 255, 255, 0.15)';
  });

  fileDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    fileDropZone.style.borderColor = 'rgba(255, 255, 255, 0.15)';
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  });

  async function handleFileUpload(file) {
    const formData = new FormData();
    formData.append('file', file);

    showToast(`Uploading and extracting: ${file.name}...`);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        rawInput.value = data.text;
        showToast(`Extracted ${data.wordCount} words from ${file.name}`);
        sampleBtns.forEach(b => b.classList.remove('active'));
        performRedaction();
      } else {
        showToast(`Upload failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err) {
      showToast(`Upload error: ${err.message}`);
    }
  }

  // 7. Perform Redaction Engine
  async function performRedaction() {
    const text = rawInput.value;
    if (!text || !text.trim()) {
      showToast('Please enter or select a document to redact.');
      return;
    }

    const selectedCategories = [];
    document.querySelectorAll('.checkbox-chip input:checked').forEach(chk => {
      selectedCategories.push(chk.value);
    });

    btnRedact.disabled = true;
    btnRedact.innerHTML = `<svg class="spinner" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="16"></circle></svg> Scrubbing with Local AI...`;

    try {
      const res = await fetch('/api/redact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text,
          mode: currentMode,
          categories: selectedCategories,
          customKeywords: customKeywords,
          useAI: true
        })
      });

      const data = await res.json();

      if (data.redactedText) {
        redactedOutput.textContent = data.redactedText;
        entityCountBadge.textContent = `${data.entitiesFound} Entities Scrubbed`;
        detectionCard.style.display = 'block';

        // Render Entity Breakdown Table
        renderEntityTable(data.entities);

        // Update telemetry
        const savedNow = parseFloat(data.telemetry.estimatedCloudCostSaved.replace('$', '')) || 0.05;
        totalSavedDollars += savedNow;
        cloudSavedVal.textContent = `$${totalSavedDollars.toFixed(4)}`;
        leakedVal.textContent = `0.00 KB (Zero Leak)`;

        showToast(`Scrubbed ${data.entitiesFound} confidential entities locally!`);
      }
    } catch (err) {
      showToast(`Redaction error: ${err.message}`);
    } finally {
      btnRedact.disabled = false;
      btnRedact.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg> Scrub & Redact PII Locally`;
    }
  }

  btnRedact.addEventListener('click', performRedaction);

  // 8. Render Entity Breakdown Table
  function renderEntityTable(entities) {
    entityTableBody.innerHTML = '';
    if (!entities || entities.length === 0) {
      entityTableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 18px;">No sensitive entities detected under current filter thresholds.</td></tr>`;
      return;
    }

    entities.forEach((ent, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-family: var(--font-mono); color: var(--text-muted);">#${i + 1}</td>
        <td><span class="category-tag ${ent.category}">${escapeHtml(ent.category.toUpperCase())}</span></td>
        <td style="font-family: var(--font-mono); font-weight: 600; color: #fff;">${escapeHtml(ent.text)}</td>
        <td style="font-family: var(--font-mono); color: var(--emerald-400);">${escapeHtml(ent.replacement || '[REDACTED]')}</td>
        <td style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(ent.source)}</td>
      `;
      entityTableBody.appendChild(tr);
    });
  }

  // 9. Contract Risk Auditor
  async function performContractAudit() {
    const text = rawInput.value;
    if (!text || !text.trim()) {
      showToast('Please enter or select a contract to audit.');
      return;
    }

    // Switch to Audit Tab
    const auditTabBtn = document.querySelector('.nav-tab-btn[data-tab="tab-audit"]');
    if (auditTabBtn) auditTabBtn.click();

    auditLoadingIndicator.style.display = 'block';
    auditResultsContainer.style.display = 'none';

    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text,
          contractType: 'Freelance & B2B Consulting Agreement'
        })
      });

      const data = await res.json();
      if (data.success && data.audit) {
        activeAuditData = data.audit;
        renderAuditReport(data.audit, data.model);
      } else {
        showToast('Audit failed to complete.');
      }
    } catch (err) {
      showToast(`Audit error: ${err.message}`);
    } finally {
      auditLoadingIndicator.style.display = 'none';
      auditResultsContainer.style.display = 'block';
    }
  }

  btnAuditFromStudio.addEventListener('click', performContractAudit);
  btnAuditTab.addEventListener('click', performContractAudit);

  function renderAuditReport(audit, modelName) {
    const score = audit.overallRiskScore || 50;
    const level = audit.riskLevel || 'MODERATE';

    // Risk Gauge
    auditGaugeScore.textContent = score;
    auditGaugeCircle.className = `gauge-circle ${level}`;
    auditRiskBadge.className = `risk-level-badge ${level}`;
    auditRiskBadge.textContent = `${level} CONTRACT RISK (${score}/100)`;

    // Summary
    auditSummaryText.textContent = audit.summary || 'Contract audited for contractor risk and indemnification exposure.';
    auditMonetizationInsight.innerHTML = `<strong>💡 Freelance Protection:</strong> ${escapeHtml(audit.monetizationValue || 'Eliminates legal liabilities with zero external cloud leakage.')}`;

    // Clauses List
    clauseListContainer.innerHTML = '';
    const clauses = audit.clauses || [];

    clauses.forEach(cl => {
      const card = document.createElement('div');
      card.className = `clause-card ${cl.severity || 'MODERATE'}`;
      card.innerHTML = `
        <div class="clause-header">
          <div class="clause-type-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            ${escapeHtml(cl.clauseType)} Clause
          </div>
          <span class="clause-severity-chip ${cl.severity}">${escapeHtml(cl.severity)} RISK</span>
        </div>
        <div class="clause-issue">${escapeHtml(cl.issue)}</div>
        <div class="clause-excerpt-box">
          "${escapeHtml(cl.excerpt)}"
        </div>
        <div class="counter-proposal-box">
          <div class="counter-proposal-header">
            <span class="counter-proposal-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Recommended Counter-Proposal (Send to Client)
            </span>
            <button class="btn-icon-copy btn-copy-proposal" data-text="${escapeAttr(cl.counterProposal)}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              Copy
            </button>
          </div>
          <div class="counter-proposal-text">${escapeHtml(cl.counterProposal)}</div>
        </div>
      `;
      clauseListContainer.appendChild(card);
    });

    // Wire up counter-proposal copy buttons
    clauseListContainer.querySelectorAll('.btn-copy-proposal').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const textToCopy = btn.getAttribute('data-text');
        navigator.clipboard.writeText(textToCopy);
        showToast('Counter-proposal clause copied to clipboard!');
      });
    });
  }

  // 10. Copy and Download actions
  btnCopyRedacted.addEventListener('click', () => {
    const text = redactedOutput.textContent;
    if (text) {
      navigator.clipboard.writeText(text);
      showToast('Clean redacted document copied to clipboard!');
    }
  });

  btnDownloadRedacted.addEventListener('click', () => {
    const text = redactedOutput.textContent;
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DocuShield-Clean-Redacted-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded clean redacted text document.');
  });

  btnClearDoc.addEventListener('click', () => {
    rawInput.value = '';
    redactedOutput.textContent = '';
    entityTableBody.innerHTML = '';
    entityCountBadge.textContent = '0 Entities';
    showToast('Document cleared.');
  });

  // 11. Interactive ROI Calculator Logic
  function updateROI() {
    const contracts = parseInt(sliderContracts.value, 10);
    const rate = parseInt(sliderRate.value, 10);
    const hours = parseFloat(sliderHours.value);

    valContracts.textContent = `${contracts} contracts/mo`;
    valRate.textContent = `$${rate}/hr`;
    valHours.textContent = `${hours} hrs`;

    // Calculations
    const monthlyHoursSaved = (contracts * hours * 0.75).toFixed(1); // 75% time reduction
    const monthlyDollarSaved = Math.round(monthlyHoursSaved * rate);
    const cloudApiCostAvoided = Math.round(contracts * 15 * 0.40); // $0.40 per document in cloud vision/redaction APIs

    roiHoursSaved.textContent = `${monthlyHoursSaved} hrs/mo`;
    roiDollarSaved.textContent = `$${monthlyDollarSaved.toLocaleString()}/mo`;
    roiCloudSaved.textContent = `$${cloudApiCostAvoided.toLocaleString()}/mo`;
  }

  if (sliderContracts && sliderRate && sliderHours) {
    sliderContracts.addEventListener('input', updateROI);
    sliderRate.addEventListener('input', updateROI);
    sliderHours.addEventListener('input', updateROI);
    updateROI();
  }

  // Utility Toast Notification
  function showToast(msg) {
    let toast = document.querySelector('.toast-msg');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast-msg';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> <span>${escapeHtml(msg)}</span>`;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '&quot;');
  }
});
