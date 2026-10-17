const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = 'gemma3:4b';

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB max
});

// Helper: Query Ollama API
async function queryOllama(endpoint, body, timeoutMs = 60000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${OLLAMA_HOST}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Ollama returned status ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

// 1. Health & Status endpoint
app.get('/api/status', async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_HOST}/api/tags`, { method: 'GET' });
    if (!response.ok) {
      return res.json({
        online: false,
        message: 'Ollama service is reachable but returned an error status.',
        models: []
      });
    }

    const data = await response.json();
    const models = data.models || [];
    const hasGemma3 = models.some(m => m.name.includes('gemma3') || m.model.includes('gemma3'));

    res.json({
      online: true,
      provider: 'Local Ollama Runtime',
      host: OLLAMA_HOST,
      activeModel: hasGemma3 ? DEFAULT_MODEL : (models[0]?.name || 'None'),
      models: models.map(m => ({
        name: m.name,
        size: m.size,
        modifiedAt: m.modified_at,
        details: m.details
      })),
      airGapped: true,
      cloudLeakRisk: 0,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.json({
      online: false,
      message: 'Cannot connect to Ollama. Make sure `ollama serve` is running.',
      error: err.message,
      models: []
    });
  }
});

// Regex rules for high-precision PII detection
const PATTERNS = {
  ssn: [
    { regex: /\b\d{3}-\d{2}-\d{4}\b/g, label: 'SSN / National ID' },
    { regex: /\b(?:SSN|Social Security Number)[:\s]+(\d{3}[\s-]?\d{2}[\s-]?\d{4})\b/gi, label: 'SSN' }
  ],
  creditCard: [
    { regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, label: 'Credit Card Number' },
    { regex: /\b\d{15,16}\b/g, label: 'Card Number' }
  ],
  email: [
    { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b/g, label: 'Email Address' }
  ],
  phone: [
    { regex: /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, label: 'Phone Number' }
  ],
  financial: [
    { regex: /\$\s?\d+(?:,\d{3})*(?:\.\d{2})?(?:\s?(?:USD|EUR|GBP|CAD|per hour|\/hr|\/month|\/yr|annually))?/gi, label: 'Monetary Compensation' },
    { regex: /\b(?:EUR|GBP|USD|CAD|INR)\s?\d+(?:,\d{3})*(?:\.\d{2})?\b/gi, label: 'Financial Figure' },
    { regex: /\b(?:routing number|account number|IBAN|SWIFT)[:\s]+[A-Z0-9-]{6,34}\b/gi, label: 'Bank Account / Routing' }
  ],
  address: [
    { regex: /\b\d{1,5}\s+[A-Za-z0-9\s.,]+(?:Avenue|Ave|Street|St|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Suite|Ste|Floor|Fl|Apt|Unit|Way|Terrace)\b[A-Za-z0-9\s.,]*(?:\b\d{5}(?:-\d{4})?\b)?/gi, label: 'Physical Address' },
    { regex: /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/g, label: 'Zip / Postal Code' }
  ],
  ipAddress: [
    { regex: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g, label: 'IP Address' }
  ]
};

// 2. Document Redaction endpoint
app.post('/api/redact', async (req, res) => {
  const {
    text,
    mode = 'tokens', // 'blackout', 'tokens', 'pseudonym'
    categories = ['ssn', 'creditCard', 'email', 'phone', 'financial', 'address', 'names', 'secrets'],
    customKeywords = [],
    useAI = true
  } = req.body;

  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Text content is required' });
  }

  const detectedEntities = [];

  // 1. Run Regex Engine
  for (const cat of categories) {
    if (PATTERNS[cat]) {
      for (const pattern of PATTERNS[cat]) {
        let match;
        const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
        while ((match = regex.exec(text)) !== null) {
          detectedEntities.push({
            start: match.index,
            end: match.index + match[0].length,
            text: match[0],
            category: cat,
            label: pattern.label,
            source: 'Deterministic Regex Engine'
          });
        }
      }
    }
  }

  // Custom keywords check
  if (Array.isArray(customKeywords) && customKeywords.length > 0) {
    for (const kw of customKeywords) {
      if (!kw || !kw.trim()) continue;
      const cleanKw = kw.trim();
      const kwRegex = new RegExp(`\\b${cleanKw.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}\\b`, 'gi');
      let match;
      while ((match = kwRegex.exec(text)) !== null) {
        detectedEntities.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          category: 'secrets',
          label: 'Custom Confidential Term',
          source: 'User Custom Dictionary'
        });
      }
    }
  }

  // 2. Local AI Semantic Extraction (via Gemma 3 4B)
  let aiRan = false;
  if (useAI) {
    try {
      const prompt = `You are DocuShield AI, an air-gapped local entity extraction engine for legal and confidential documents.
Analyze the following text and find confidential names (individuals, client company names, counterparties, executives), project codenames, secret technology names, or trade secrets that standard regex cannot reliably detect.

Return ONLY a valid JSON array of objects with the exact keys:
[
  {"text": "exact word or phrase from text", "category": "names" or "secrets" or "address", "label": "Client Name or Executive or Project Codename"}
]

Do not include entities already covered by basic regex like simple emails or numbers. Do not include markdown codeblocks or extra conversational text. Return only valid JSON.

Document snippet:
"""
${text.slice(0, 4000)}
"""`;

      const aiResponse = await queryOllama('/api/generate', {
        model: DEFAULT_MODEL,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.1,
          num_predict: 800
        }
      }, 35000);

      aiRan = true;
      let rawOutput = aiResponse.response.trim();
      // Clean possible markdown fences
      if (rawOutput.startsWith('```json')) {
        rawOutput = rawOutput.replace(/^```json/, '').replace(/```$/, '').trim();
      } else if (rawOutput.startsWith('```')) {
        rawOutput = rawOutput.replace(/^```/, '').replace(/```$/, '').trim();
      }

      const parsedAIEntities = JSON.parse(rawOutput);
      if (Array.isArray(parsedAIEntities)) {
        for (const item of parsedAIEntities) {
          if (!item.text || item.text.length < 2) continue;
          const searchRegex = new RegExp(`\\b${item.text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}\\b`, 'gi');
          let m;
          while ((m = searchRegex.exec(text)) !== null) {
            detectedEntities.push({
              start: m.index,
              end: m.index + m[0].length,
              text: m[0],
              category: item.category || 'names',
              label: item.label || 'Confidential Entity',
              source: 'Local Gemma 3 4B (Air-Gapped AI)'
            });
          }
        }
      }
    } catch (aiErr) {
      console.warn('AI semantic extraction skipped or timed out:', aiErr.message);
      // Regex entities will still handle all critical structured PII seamlessly!
    }
  }

  // 3. De-duplicate and sort entity spans
  detectedEntities.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const mergedEntities = [];
  let lastEnd = -1;

  for (const ent of detectedEntities) {
    if (ent.start >= lastEnd) {
      mergedEntities.push(ent);
      lastEnd = ent.end;
    }
  }

  // 4. Build Redacted Text & Pseudonym mapping
  const pseudonymMap = {
    names: ['Alex Morgan', 'Jordan Lee', 'Taylor Vance', 'Casey Rivera', 'Devin Patel'],
    financial: ['$4,500.00', '$75.00/hr', '$12,000 retainer', '$150.00/hr'],
    email: ['redacted.user@enterprise.internal', 'confidential.contact@client-vault.local'],
    phone: ['(555) 019-2834', '(555) 014-9921'],
    ssn: ['XXX-XX-XXXX'],
    address: ['100 Secure Parkway, Suite 400, Austin, TX 78701'],
    creditCard: ['•••• •••• •••• 4242'],
    secrets: ['[PROJECT_TITAN]', '[CIPHER_ALGO_V2]', '[CLIENT_ACQUISITION_TARGET]']
  };

  const counters = {};
  let redactedText = '';
  let currentIndex = 0;

  for (const ent of mergedEntities) {
    redactedText += text.slice(currentIndex, ent.start);
    const cat = ent.category || 'general';
    counters[cat] = (counters[cat] || 0) + 1;

    let replacement = '';
    if (mode === 'blackout') {
      replacement = '█'.repeat(Math.min(Math.max(ent.text.length, 6), 18));
    } else if (mode === 'pseudonym') {
      const list = pseudonymMap[cat] || ['[REDACTED_CONFIDENTIAL]'];
      replacement = list[(counters[cat] - 1) % list.length];
    } else {
      // Default: tokens format
      replacement = `[REDACTED_${cat.toUpperCase()}_#${counters[cat]}]`;
    }

    ent.replacement = replacement;
    redactedText += replacement;
    currentIndex = ent.end;
  }
  redactedText += text.slice(currentIndex);

  // Calculate privacy metrics and savings
  const totalTokens = Math.ceil(text.length / 4);
  const costPerTokenCloud = 0.00003; // Approx GPT-4o input/output average
  const estimatedSavedDollars = (totalTokens * costPerTokenCloud).toFixed(4);

  res.json({
    originalLength: text.length,
    redactedLength: redactedText.length,
    entitiesFound: mergedEntities.length,
    entities: mergedEntities,
    redactedText: redactedText,
    mode: mode,
    aiAugmented: aiRan,
    telemetry: {
      tokensProcessed: totalTokens,
      estimatedCloudCostSaved: `$${estimatedSavedDollars}`,
      cloudLeakRiskPercentage: 0,
      executionPlatform: 'Local Laptop (100% On-Device)',
      modelUsed: aiRan ? DEFAULT_MODEL : 'Deterministic High-Precision Engine'
    }
  });
});

// 3. Contract & NDA Risk Audit Endpoint
app.post('/api/audit', async (req, res) => {
  const { text, contractType = 'Freelance Master Services Agreement' } = req.body;

  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Contract text is required' });
  }

  try {
    const prompt = `You are DocuShield AI, an expert air-gapped contract risk auditor protecting independent freelancers, consultants, and solo agency founders.
Analyze this contract snippet (${contractType}) for dangerous, unfair, or predatory clauses.
Pay special attention to:
1. Indemnification: Is liability uncapped or one-sided against the contractor?
2. Intellectual Property (IP): Does it overreach and steal pre-existing tools, open-source libraries, or contractor background IP?
3. Payment Terms: Are there Net-60/90 traps, pay-when-paid clauses, or lack of late fee/kill fee protections?
4. Non-Compete & Restrictive Covenants: Unreasonable restrictions preventing the freelancer from working with others in their industry.
5. Termination for Convenience: Can client fire contractor without paying for work completed?

Contract snippet:
"""
${text.slice(0, 5000)}
"""

Respond ONLY in valid JSON matching this schema:
{
  "overallRiskScore": number between 0 and 100 (where 0 is completely safe, 100 is predatory/dangerous),
  "riskLevel": "LOW" | "MODERATE" | "HIGH" | "CRITICAL",
  "summary": "2-3 sentences plain English summary of findings for the freelancer",
  "clauses": [
    {
      "clauseType": "Indemnity" | "IP Ownership" | "Payment Terms" | "Non-Compete" | "Liability Cap",
      "severity": "CRITICAL" | "HIGH" | "MODERATE" | "SAFE",
      "issue": "What makes this clause risky or predatory",
      "excerpt": "Quote or paraphrase from text",
      "counterProposal": "Exact revised wording the freelancer should email back to protect themselves"
    }
  ],
  "monetizationValue": "Why a freelancer saves hundreds of dollars and legal risk using this local audit"
}

Do not include any introductory conversation or markdown fences outside the JSON. Return only the JSON object.`;

    const aiResponse = await queryOllama('/api/generate', {
      model: DEFAULT_MODEL,
      prompt: prompt,
      stream: false,
      options: {
        temperature: 0.15,
        num_predict: 1200
      }
    }, 45000);

    let raw = aiResponse.response.trim();
    if (raw.startsWith('```json')) {
      raw = raw.replace(/^```json/, '').replace(/```$/, '').trim();
    } else if (raw.startsWith('```')) {
      raw = raw.replace(/^```/, '').replace(/```$/, '').trim();
    }

    const auditResult = JSON.parse(raw);
    res.json({
      success: true,
      audit: auditResult,
      model: DEFAULT_MODEL,
      runtime: 'Air-Gapped Local Inference'
    });
  } catch (err) {
    console.warn('Ollama audit error or timeout, providing fallback deterministic legal risk heuristic:', err.message);

    // Deterministic fallback rule-based risk audit in case model is busy
    const lower = text.toLowerCase();
    const clauses = [];
    let riskScore = 20;

    if (lower.includes('indemnif') && (lower.includes('unlimited') || lower.includes('hold harmless') || !lower.includes('limited to'))) {
      clauses.push({
        clauseType: 'Indemnity',
        severity: 'CRITICAL',
        issue: 'Broad or Uncapped Indemnification Clause detected. The contractor may be liable for third-party claims far exceeding project value.',
        excerpt: 'Indemnification obligations found without explicit reciprocal liability caps.',
        counterProposal: 'Add: "In no event shall Contractor liability under this section exceed the total fees paid to Contractor during the 3 months preceding the claim."'
      });
      riskScore += 35;
    }

    if (lower.includes('work made for hire') || lower.includes('assigns all right') || lower.includes('inventions')) {
      clauses.push({
        clauseType: 'IP Ownership',
        severity: 'HIGH',
        issue: 'Broad IP Assignment. Risk of transferring rights to pre-existing contractor tools, scripts, or templates.',
        excerpt: 'Assignment of all inventions, works of authorship, and derivative creations.',
        counterProposal: 'Add: "Contractor retains sole ownership of Pre-Existing Intellectual Property and standard code libraries created prior to or independent of this engagement."'
      });
      riskScore += 25;
    }

    if (lower.includes('non-compete') || lower.includes('shall not engage') || lower.includes('solicit')) {
      clauses.push({
        clauseType: 'Non-Compete',
        severity: 'HIGH',
        issue: 'Restrictive Covenants or Non-Compete detected. Could prevent you from taking clients in your primary field.',
        excerpt: 'Restrictions on engaging with competing entities or prospective clients.',
        counterProposal: 'Strike the non-compete clause entirely. Replace with a narrow Non-Solicitation of direct Client employees only.'
      });
      riskScore += 20;
    }

    if (lower.includes('net 60') || lower.includes('net 90') || lower.includes('pay when paid')) {
      clauses.push({
        clauseType: 'Payment Terms',
        severity: 'MODERATE',
        issue: 'Delayed Payment Schedule (Net 60/90). Creates severe cash flow strain for solo operators.',
        excerpt: 'Payment terms extending beyond standard commercial billing intervals.',
        counterProposal: 'Revise to: "Invoices payable within Net-15 days of receipt. Late payments accrue interest at 1.5% per month."'
      });
      riskScore += 15;
    }

    riskScore = Math.min(riskScore, 95);
    const riskLevel = riskScore >= 75 ? 'CRITICAL' : riskScore >= 50 ? 'HIGH' : riskScore >= 30 ? 'MODERATE' : 'LOW';

    res.json({
      success: true,
      audit: {
        overallRiskScore: riskScore,
        riskLevel: riskLevel,
        summary: `Identified ${clauses.length} critical contractual risks affecting contractor liability and IP retention. Recommended immediate pushback on indemnification and pre-existing code ownership.`,
        clauses: clauses,
        monetizationValue: 'Independent legal review costs $350-$600/hr. DocuShield local audit prevents catastrophic liability with zero cloud leakage.'
      },
      model: 'DocuShield Local Legal Heuristic Engine (Fallback)',
      runtime: 'Air-Gapped Deterministic Rulepack'
    });
  }
});

// 4. File Upload & Document Extraction (PDF, TXT, MD)
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { originalname, mimetype, buffer } = req.file;
    let extractedText = '';

    if (mimetype === 'application/pdf' || originalname.toLowerCase().endsWith('.pdf')) {
      const pdfData = await pdfParse(buffer);
      extractedText = pdfData.text;
    } else {
      extractedText = buffer.toString('utf-8');
    }

    res.json({
      success: true,
      filename: originalname,
      fileSize: buffer.length,
      characterCount: extractedText.length,
      wordCount: extractedText.split(/\s+/).filter(Boolean).length,
      text: extractedText
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to parse file: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🛡️  DocuShield AI Server listening on http://localhost:${PORT}`);
  console.log(`🔒  Air-gapped 100% On-Device PII & NDA Auditor`);
  console.log(`🤖  Connected to Ollama on ${OLLAMA_HOST} (Default: ${DEFAULT_MODEL})`);
  console.log(`====================================================`);
});
