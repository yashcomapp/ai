// scripts/populate-topic-questions.js
// Validates and uploads individually authored questions for a topic using local mirrors.
// Usage:
//   node scripts/populate-topic-questions.js <batch.json> [--dry-run]
//
// Zero Firestore reads: validates against backups/questions_mirror.ndjson + backups/syllabus_mirror.json,
// writes only new docs to Firestore, logs manifest for rollback, and updates local questions mirror.

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const QUESTIONS_MIRROR = path.join(BACKUPS_DIR, 'questions_mirror.ndjson');
const QUESTIONS_META = path.join(BACKUPS_DIR, 'questions_mirror_meta.json');
const SYLLABUS_MIRROR = path.join(BACKUPS_DIR, 'syllabus_mirror.json');
const SNAPSHOTS_DIR = path.join(BACKUPS_DIR, 'snapshots');

const VALID_TYPES = new Set(['OSC', 'OMC', 'OAR', 'OTF', 'ONE', 'OFB']);
const VALID_VAULTS = new Set(['exam', 'practice', 'foundation']);
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'is', 'are', 'be', 'by', 'with',
  'that', 'this', 'which', 'following', 'what', 'when', 'where', 'if', 'it', 'on', 'at', 'as',
]);

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

function buildTopicLookup() {
  const syllabus = JSON.parse(fs.readFileSync(SYLLABUS_MIRROR, 'utf8'));
  const boardCodes = syllabus.boardCodes || {};
  const subjectCodes = syllabus.subjectCodes || {};
  const map = new Map();

  for (const { data } of syllabus.docs || []) {
    const board = data.board || '';
    const classNum = String(data.class || '');
    const subject = data.subject || '';
    const boardCode = data.boardCode || boardCodes[board] || (board.toUpperCase().includes('CBSE') ? 'CBSE' : 'MH');
    const subjectCode = data.subjectCode || subjectCodes[subject] || subject.substring(0, 4).toUpperCase();
    const subjectKey = `${boardCode}-${classNum}-${subjectCode}`;

    for (const ch of data.chapters || []) {
      const chNum = Number(ch.number || ch.chapterNumber);
      const chName = ch.name || '';
      for (const t of ch.topics || []) {
        const tNum = String(t.number || t.topicNumber);
        const tName = t.name || '';
        const tCode = `${subjectKey}-${chNum}-${tNum}`;
        const info = {
          board, boardCode, class: classNum, subject, subjectCode,
          chapterNumber: chNum, chapterName: chName,
          parentTopicCode: tCode, parentTopicName: tName,
          topicCode: tCode, subtopicCode: tCode,
          topicNumber: tNum, subtopicNumber: tNum,
          topicName: tName, subtopicName: tName,
          topic: `${tNum} ${tName}`,
          subtopic: tName,
        };
        map.set(tCode, info);
        for (const sub of t.subtopics || []) {
          const sNum = String(sub.number || sub.subtopicNumber || sub.topicNumber);
          const sName = sub.name || '';
          const sCode = `${subjectKey}-${chNum}-${sNum}`;
          map.set(sCode, {
            ...info,
            topicCode: sCode, subtopicCode: sCode,
            topicNumber: sNum, subtopicNumber: sNum,
            topicName: sName, subtopicName: sName,
            topic: `${sNum} ${sName}`,
            subtopic: sName,
          });
        }
      }
    }
  }
  return map;
}

async function loadExistingForTopics(targetTopics) {
  const existingIds = new Set();
  const byTopic = new Map(); // topicCode -> { counts, maxSeq: {type->num}, stems: Set[] }
  for (const tc of targetTopics) {
    byTopic.set(tc, { total: 0, byVault: {}, maxSeq: {}, stems: [] });
  }

  const rl = readline.createInterface({
    input: fs.createReadStream(QUESTIONS_MIRROR, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.id) existingIds.add(o.id);
    const d = o.data || o;
    const tc = d.topicCode;
    if (!byTopic.has(tc)) continue;
    const rec = byTopic.get(tc);
    rec.total++;
    const v = String(d.vault || 'unknown').toLowerCase();
    rec.byVault[v] = (rec.byVault[v] || 0) + 1;
    const qc = String(d.questionCode || '');
    const m = qc.match(/-([A-Z]{3})-(\d+)$/);
    if (m) {
      rec.maxSeq[m[1]] = Math.max(rec.maxSeq[m[1]] || 0, parseInt(m[2], 10));
    }
    rec.stems.push(tokenize(d.text || ''));
  }

  return { existingIds, byTopic };
}

const DEFAULT_ASSERTION_REASON_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and Reason (R) is the correct explanation of Assertion (A).',
  'Both Assertion (A) and Reason (R) are true, but Reason (R) is NOT the correct explanation of Assertion (A).',
  'Assertion (A) is true, but Reason (R) is false.',
  'Assertion (A) is false, but Reason (R) is true.',
];

const AI_DRAFT_LEAK_RX = /\b(wait,?\s+let'?s\s+(?:recalculate|check|re-?check|adjust|fix|make)|let'?s\s+(?:make|set|change)\s+(?:option|options|assertion|reason|the\s+answer|a|b|c|d)\b|wait:\s*that\s+makes|oops|my\s+mistake|i\s+made\s+an?\s+error)\b/i;
const BOILERPLATE_RX = /\(variant\s+\d+\)|\*\*\s*(?:concept|derivation|explanation|answer|solution)\s*:\s*\*\*/i;
const BOILERPLATE_OPTION_PATTERNS = [
  { rx: /\bCentral\s+(?:biological|scientific)\s+element\s+in\s+Chapter\b/i, reason: 'chapter boilerplate' },
  { rx: /^\s*(?:Supports|Associated with)\s*:/i, reason: 'template prefix' },
  { rx: /\bdead metal\b/i, reason: 'non-academic filler' },
  { rx: /\brandom guess\b/i, reason: 'non-academic filler' },
  { rx: /\bgrowth-irrelevant\b/i, reason: 'non-standard filler' },
  { rx: /\bcoaching franchise\b/i, reason: 'non-academic filler' },
  { rx: /\bforeign-currency\b/i, reason: 'non-academic filler' },
];
const COST_FILLER_RX = /\b(cheaper|more expensive|less expensive|least expensive|too expensive|construction costs)\b/i;
const FINANCIAL_STEM_RX = /\b(cost|price|rupee|₹|rs\.?|profit|loss|discount|tax|income|budget|interest|80c|salary|wage|buy|sell)\b/i;

function getVisibleOptionText(s) {
  return String(s || '')
    .replace(/\\(?:text|mathrm|mathbf|textbf|textit)\s*\{([^}]*)\}/g, '$1')
    .replace(/\\frac\s*\{([^}]*)\}\s*\{([^}]*)\}/g, '$1/$2')
    .replace(/\\sqrt\s*\{([^}]*)\}/g, '√$1')
    .replace(/\\(?:left|right|displaystyle|quad|qquad)\b/g, '')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/[{}\\^_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNumericOrMathOption(s) {
  const vis = getVisibleOptionText(s);
  if (/^[-+]?\d+(?:\.\d+)?(?:\s*[a-zA-Z%°/²³^]+)?$/.test(vis)) return true;
  const longWords = vis.match(/[a-zA-Z]{4,}/g) || [];
  return longWords.length <= 1 && /[\d√π°/=<>±×÷:]/.test(vis);
}

function extractAssertionReason(text) {
  const m = String(text || '').match(/assertion\s*\(a\)\s*:\s*([\s\S]*?)\s*reason\s*\(r\)\s*:\s*([\s\S]*)/i);
  if (!m) return { assertion: '', reason: '' };
  return { assertion: m[1].trim(), reason: m[2].trim() };
}

function normVal(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function checkBalancedKatex(str, label, errs) {
  const s = String(str || '');
  const openInline = (s.match(/\\\(/g) || []).length;
  const closeInline = (s.match(/\\\)/g) || []).length;
  if (openInline !== closeInline) errs.push(`Unbalanced inline KaTeX \\( \\) in ${label}`);
  const openDisp = (s.match(/\\\[/g) || []).length;
  const closeDisp = (s.match(/\\\]/g) || []).length;
  if (openDisp !== closeDisp) errs.push(`Unbalanced display KaTeX \\[ \\] in ${label}`);
  const unescapedDollar = (s.match(/(?<!\\)\$/g) || []).length;
  if (unescapedDollar > 0) errs.push(`Raw $ delimiter found in ${label} (use \\( \\))`);
}

function validateQuestion(q, topicInfo, existingStems) {
  const errs = [];
  if (!VALID_TYPES.has(q.type)) errs.push(`Invalid type: ${q.type}`);
  if (!VALID_VAULTS.has(q.vault)) errs.push(`Invalid vault: ${q.vault}`);

  const text = String(q.text || '').trim();
  if (text.length < 15) errs.push('Question text too short');
  if (BOILERPLATE_RX.test(text)) errs.push('Boilerplate heading or (Variant N) in stem');
  if (AI_DRAFT_LEAK_RX.test(text)) errs.push('AI draft leak text in stem');
  checkBalancedKatex(text, 'stem', errs);

  const sol = String(q.solution || q.explanation || '').trim();
  if (sol.length < 50) errs.push(`Solution too short (${sol.length} chars; min 50)`);
  if (AI_DRAFT_LEAK_RX.test(sol)) errs.push('AI draft leak text in solution');
  if (BOILERPLATE_RX.test(sol)) errs.push('Boilerplate heading in solution');
  checkBalancedKatex(sol, 'solution', errs);

  if (q.type === 'OAR' && (!/assertion\s*\(a\)\s*:/i.test(text) || !/reason\s*\(r\)\s*:/i.test(text))) {
    errs.push('OAR stem must contain both "Assertion (A):" and "Reason (R):"');
  }

  if (q.type === 'OSC' || q.type === 'OMC' || q.type === 'OAR') {
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errs.push(`${q.type} must have 4 options`);
    } else {
      const rawOpts = q.type === 'OAR'
        ? [...DEFAULT_ASSERTION_REASON_OPTIONS]
        : q.options.map((o) => String(o).trim());
      if (rawOpts.some((o) => !o)) errs.push('Empty option text');
      const norm = rawOpts.map(normVal);
      if (new Set(norm).size !== 4) errs.push('Duplicate options (normalized)');
      rawOpts.forEach((o, idx) => checkBalancedKatex(o, `option ${idx + 1}`, errs));

      // Psychometric option-length imbalance check (OSC/OMC)
      if ((q.type === 'OSC' || q.type === 'OMC') && !rawOpts.every(isNumericOrMathOption)) {
        const lens = rawOpts.map((s) => getVisibleOptionText(s).length);
        for (let i = 0; i < lens.length; i++) {
          const otherAvg = lens.filter((_, j) => j !== i).reduce((a, b) => a + b, 0) / (lens.length - 1);
          if (otherAvg > 0 && lens[i] / otherAvg >= 2.5 && lens[i] >= 75 && lens[i] - otherAvg >= 45) {
            errs.push(`Option length imbalance: Option ${String.fromCharCode(65 + i)} (${lens[i]} chars) is ${(lens[i] / otherAvg).toFixed(2)}x longer than others (avg ${otherAvg.toFixed(1)})`);
          }
        }
      }

      // Non-academic / boilerplate / cost-filler option guard (OSC/OMC)
      if (q.type !== 'OAR') {
        const isFinancial = FINANCIAL_STEM_RX.test(text);
        rawOpts.forEach((opt, i) => {
          for (const { rx, reason } of BOILERPLATE_OPTION_PATTERNS) {
            if (rx.test(opt)) errs.push(`Boilerplate option ${String.fromCharCode(65 + i)} (${reason})`);
          }
          if (!isFinancial && COST_FILLER_RX.test(opt)) {
            errs.push(`Cost-filler option ${String.fromCharCode(65 + i)} on non-financial stem`);
          }
        });
      }
    }
    const ans = String(q.correctAnswer || '').trim().toUpperCase();
    if (q.type === 'OMC') {
      const parts = ans.split(',').map((s) => s.trim()).filter(Boolean);
      if (new Set(parts).size < 2 || parts.some((p) => !['A', 'B', 'C', 'D'].includes(p))) {
        errs.push(`Invalid OMC correctAnswer: ${q.correctAnswer}`);
      }
    } else if (!['A', 'B', 'C', 'D'].includes(ans)) {
      errs.push(`Invalid ${q.type} correctAnswer: ${q.correctAnswer}`);
    } else {
      const rx = /(?:correct\s+(?:answer|option|choice)\s+is|corresponding\s+to|this\s+aligns\s+with|matches|yields)\s*(?:\*\*)?\s*option\s*\(?([A-D])\)?(?:\*\*)?(?:\s*[.,):]|\s*$)/gi;
      let lastLetter = null;
      let m;
      while ((m = rx.exec(sol)) !== null) lastLetter = m[1].toUpperCase();
      if (lastLetter && lastLetter !== ans) {
        errs.push(`Solution references option ${lastLetter} but correctAnswer is ${ans}`);
      }
    }
  } else if (q.type === 'OTF') {
    const ans = String(q.correctAnswer || '').trim().toLowerCase();
    if (!['true', 'false'].includes(ans)) errs.push(`Invalid OTF answer: ${q.correctAnswer}`);
  } else if (q.type === 'ONE') {
    const ans = String(q.correctAnswer || '').trim();
    if (!/^-?\d+(\.\d+)?$/.test(ans)) errs.push(`Invalid ONE numeric answer: ${q.correctAnswer}`);
  } else if (q.type === 'OFB') {
    if (!String(q.correctAnswer || '').trim()) errs.push('Empty OFB answer');
  }

  const toks = tokenize(text);
  for (const prev of existingStems) {
    if (jaccard(toks, prev) >= 0.75) {
      errs.push(`Near-duplicate stem detected (Jaccard >= 0.75): "${text.slice(0, 70)}..."`);
      break;
    }
  }

  return { errs, toks };
}

function initFirebase() {
  const admin = require('firebase-admin');
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const idx = trimmed.indexOf('=');
        if (idx > 0) {
          let v = trimmed.slice(idx + 1).trim();
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
          process.env[trimmed.slice(0, idx).trim()] = v;
        }
      }
    });
  }
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!admin.apps.length) {
    const cred = JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf-8'));
    admin.initializeApp({
      credential: admin.credential.cert(cred),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom',
    });
  }
  return { admin, db: admin.firestore() };
}

(async () => {
  const batchFile = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');
  if (!batchFile || !fs.existsSync(batchFile)) {
    console.error('Usage: node scripts/populate-topic-questions.js <batch.json> [--dry-run]');
    process.exit(1);
  }

  const rawBatch = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
  const items = Array.isArray(rawBatch) ? rawBatch : rawBatch.questions;
  if (!Array.isArray(items) || !items.length) {
    console.error('No questions array found in batch file.');
    process.exit(1);
  }

  const topicLookup = buildTopicLookup();
  const targetTopics = new Set(items.map((q) => q.topicCode));
  for (const tc of targetTopics) {
    if (!topicLookup.has(tc)) {
      console.error(`Unknown topicCode in syllabus_mirror.json: ${tc}`);
      process.exit(1);
    }
  }

  const { existingIds, byTopic } = await loadExistingForTopics(targetTopics);
  const prepared = [];
  let errorCount = 0;
  const nowIso = new Date().toISOString();

  for (let i = 0; i < items.length; i++) {
    const q = items[i];
    const info = topicLookup.get(q.topicCode);
    const rec = byTopic.get(q.topicCode);
    const { errs, toks } = validateQuestion(q, info, rec.stems);
    if (errs.length) {
      console.error(`[#${i}] ${q.topicCode} ${q.type}: ${errs.join(' | ')}`);
      errorCount++;
      continue;
    }

    const nextSeq = (rec.maxSeq[q.type] || 0) + 1;
    rec.maxSeq[q.type] = nextSeq;
    const seqStr = String(nextSeq).padStart(3, '0');
    const questionCode = `${q.topicCode}-${q.type}-${seqStr}`;
    let docId = questionCode;
    if (existingIds.has(docId)) {
      let k = nextSeq + 1;
      while (existingIds.has(`${q.topicCode}-${q.type}-${String(k).padStart(3, '0')}`)) k++;
      rec.maxSeq[q.type] = k;
      docId = `${q.topicCode}-${q.type}-${String(k).padStart(3, '0')}`;
    }
    existingIds.add(docId);
    rec.stems.push(toks);
    rec.total++;
    rec.byVault[q.vault] = (rec.byVault[q.vault] || 0) + 1;

    const sol = String(q.solution || q.explanation).trim();
    const docData = {
      questionCode: docId,
      board: info.board,
      boardCode: info.boardCode,
      class: info.class,
      subject: info.subject,
      subjectCode: info.subjectCode,
      chapterNumber: info.chapterNumber,
      parentTopicCode: info.parentTopicCode,
      parentTopicName: info.parentTopicName,
      topicCode: info.topicCode,
      subtopicCode: info.subtopicCode,
      topicNumber: info.topicNumber,
      subtopicNumber: info.subtopicNumber,
      topicName: info.topicName,
      subtopicName: info.subtopicName,
      topic: info.topic,
      subtopic: info.subtopic,
      examCategory: 'objective',
      type: q.type,
      vault: q.vault,
      difficulty: q.difficulty || (q.vault === 'foundation' ? 'hard' : 'medium'),
      bloomLevel: q.bloomLevel || (q.vault === 'foundation' ? 'Analyze' : 'Apply'),
      marks: q.marks || 4,
      status: 'active',
      isLegacy: false,
      text: String(q.text).trim(),
      correctAnswer: q.type === 'OTF'
        ? String(q.correctAnswer).trim().toLowerCase()
        : (q.type === 'OSC' || q.type === 'OMC' || q.type === 'OAR')
          ? String(q.correctAnswer).trim().toUpperCase()
          : String(q.correctAnswer).trim(),
      solution: sol,
      explanation: sol,
      ...(q.type === 'OAR'
        ? {
            options: [...DEFAULT_ASSERTION_REASON_OPTIONS],
            ...extractAssertionReason(q.text),
            correctAnswers: [String(q.correctAnswer).trim().toUpperCase()],
          }
        : Array.isArray(q.options)
          ? { options: q.options.map((o) => String(o).trim()) }
          : {}),
      ...(q.type === 'OTF' && !Array.isArray(q.options) ? { options: ['True', 'False'] } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    prepared.push({ id: docId, data: docData });
  }

  // Batch-level OAR answer-key skew guard (<= 50% 'A' when >= 4 OARs per topic)
  const oarDist = {};
  for (const p of prepared) {
    if (p.data.type !== 'OAR') continue;
    const tc = p.data.topicCode;
    if (!oarDist[tc]) oarDist[tc] = { A: 0, B: 0, C: 0, D: 0 };
    if (oarDist[tc][p.data.correctAnswer] !== undefined) oarDist[tc][p.data.correctAnswer]++;
  }
  for (const [tc, dist] of Object.entries(oarDist)) {
    const total = dist.A + dist.B + dist.C + dist.D;
    if (total >= 4 && dist.A / total > 0.5) {
      console.error(`OAR answer-key skew in ${tc}: ${dist.A}/${total} (${Math.round((dist.A / total) * 100)}%) are 'A'. Max allowed is 50%.`);
      errorCount++;
    }
  }

  if (errorCount > 0) {
    console.error(`\nValidation failed with ${errorCount} error(s). Aborting upload (0 Firestore writes).`);
    process.exit(1);
  }

  console.log(`Validated ${prepared.length} new question(s) (0 Firestore reads).`);
  for (const [tc, rec] of byTopic.entries()) {
    console.log(`  ${tc} -> projected total: ${rec.total} ${JSON.stringify(rec.byVault)}`);
  }

  if (dryRun) {
    console.log('Dry run complete. Nothing written.');
    process.exit(0);
  }

  const { admin, db } = initFirebase();
  const ts = admin.firestore.Timestamp.now();

  // Save rollback manifest (ids added)
  const slug = [...targetTopics].join('_').slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '-');
  const snapDir = path.join(SNAPSHOTS_DIR, `populate_${slug}_${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.mkdirSync(snapDir, { recursive: true });
  fs.writeFileSync(path.join(snapDir, 'added_ids.json'), JSON.stringify(prepared.map((p) => p.id), null, 2));

  // Write in batches of 400
  let written = 0;
  for (let i = 0; i < prepared.length; i += 400) {
    const chunk = prepared.slice(i, i + 400);
    const batch = db.batch();
    for (const item of chunk) {
      batch.set(db.collection('questions').doc(item.id), {
        ...item.data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
    await batch.commit();
    written += chunk.length;
  }

  // Append to local questions mirror + update meta
  const appendLines = prepared.map((p) => JSON.stringify(p)).join('\n') + '\n';
  fs.appendFileSync(QUESTIONS_MIRROR, appendLines);
  const meta = JSON.parse(fs.readFileSync(QUESTIONS_META, 'utf8'));
  meta.count = (meta.count || 0) + written;
  meta.lastSyncedAt = nowIso;
  meta.updatedAt = nowIso;
  fs.writeFileSync(QUESTIONS_META, JSON.stringify(meta, null, 2));

  console.log(`Uploaded ${written} question(s) to Firestore (0 reads, ${written} writes) and updated local mirror (total: ${meta.count}).`);
  console.log(`Rollback manifest: ${snapDir}`);
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
