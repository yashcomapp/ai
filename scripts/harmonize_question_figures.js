const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const fs = require('fs');
const path = require('path');

const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');

async function main() {
  const targetQIds = [
    'MH-9-MTH1-4-4.4.3-OSC-324',
    'MH-9-MTH1-4-4.4.3-OSC-338',
    'MH-9-MTH1-4-4.4.3-OSC-356'
  ];

  console.log(`Checking ${targetQIds.length} target questions...`);

  // 1. Rule Q Snapshot
  const targetDir = path.join(__dirname, '..', 'backups', 'snapshots');
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotId = `snapshot_${timestamp}_harmonize_svg_figures`;
  const snapshotFile = path.join(targetDir, `${snapshotId}.json`);

  const prevDocs = [];
  for (const qid of targetQIds) {
    const docSnap = await adminDb.collection('questions').doc(qid).get();
    if (docSnap.exists) {
      prevDocs.push({ id: docSnap.id, ...docSnap.data() });
    }
  }

  // Also check if exam doc has cached questions
  const examSnap = await adminDb.collection('exams').doc('031-MH-9-Ratio and-4.4-291126').get();
  let prevExamDoc = null;
  if (examSnap.exists) {
    prevExamDoc = { id: examSnap.id, ...examSnap.data() };
  }

  fs.writeFileSync(snapshotFile, JSON.stringify({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: `Rule Q snapshot before harmonizing SVG figure contrast and styling for Class 9 Ratio and Proportion geometry questions`,
    count: prevDocs.length + (prevExamDoc ? 1 : 0),
    questions: prevDocs,
    exam: prevExamDoc
  }, null, 2));

  await adminDb.collection('_systemBackups').doc(snapshotId).set({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: `Rule Q snapshot before harmonizing SVG figure contrast and styling for Class 9 Ratio and Proportion geometry questions`,
    count: prevDocs.length + (prevExamDoc ? 1 : 0),
    snapshotFile
  });
  console.log(`Snapshot saved: ${snapshotId} (${prevDocs.length} questions backed up)`);

  // 2. Harmonize Questions
  const standardSvgStyle = 'style="max-width:340px; width:100%; height:auto; display:block; margin:8px auto; background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:10px; box-sizing:border-box;"';

  const batch = adminDb.batch();

  for (const docData of prevDocs) {
    const qid = docData.id;
    let text = docData.text || '';
    let questionText = docData.questionText || text;

    // Inject standard style into <svg> tag if not present
    const upgradeSvg = (str) => {
      return str.replace(/<svg\b([^>]*?)>/gi, (match, attrs) => {
        if (/style\s*=/i.test(attrs)) {
          return match.replace(/style\s*=\s*["'][^"']*["']/i, standardSvgStyle);
        }
        return `<svg ${attrs} ${standardSvgStyle}>`;
      });
    };

    const newText = upgradeSvg(text);
    const newQText = upgradeSvg(questionText);

    console.log(`Updating ${qid}:`);
    console.log(`  hasFigure: true`);
    console.log(`  SVG upgraded with standard white canvas & border`);

    // @question-gate-allow: SVG canvas/border styling upgrade only (no answer/stem change)
    const qRef = adminDb.collection('questions').doc(qid);
    batch.update(qRef, {
      text: newText,
      questionText: newQText,
      hasFigure: true,
      updatedAt: Date.now()
    });
  }

  // 3. If exam doc has questions array, update them as well
  if (prevExamDoc && Array.isArray(prevExamDoc.questions) && prevExamDoc.questions.length > 0) {
    let examModified = false;
    const updatedExamQuestions = prevExamDoc.questions.map(q => {
      const qCode = q.questionCode || q.id;
      if (targetQIds.includes(qCode)) {
        examModified = true;
        let t = q.text || '';
        let qt = q.questionText || t;
        const upgradeSvg = (str) => str.replace(/<svg\b([^>]*?)>/gi, (m, attrs) => {
          if (/style\s*=/i.test(attrs)) return m.replace(/style\s*=\s*["'][^"']*["']/i, standardSvgStyle);
          return `<svg ${attrs} ${standardSvgStyle}>`;
        });
        return {
          ...q,
          text: upgradeSvg(t),
          questionText: upgradeSvg(qt),
          hasFigure: true
        };
      }
      return q;
    });

    if (examModified) {
      console.log(`Updating cached questions in exam document 031-MH-9-Ratio and-4.4-291126...`);
      const examRef = adminDb.collection('exams').doc('031-MH-9-Ratio and-4.4-291126');
      batch.update(examRef, {
        questions: updatedExamQuestions,
        updatedAt: Date.now()
      });
    }
  }

  await batch.commit();
  console.log(`Successfully committed updates for ${prevDocs.length} questions and exam document.`);
}

main().then(() => process.exit(0)).catch(err => {
  console.error('Error harmonizing SVG figures:', err);
  process.exit(1);
});
