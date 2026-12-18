'use client';

import { useEffect, useState, useCallback } from 'react';
import { auth } from '@/lib/firebase/client';

interface MirrorStatus {
  available: boolean;
  initialized?: boolean;
  hasSnapshot?: boolean;
  count?: number;
  sizeMb?: number;
  lastSyncedAt?: string;
  seededFrom?: string;
  syncedCount?: number;
  message?: string;
  audit?: {
    totalScanned: number;
    firestoreReadsUsed: number;
    missingSolution: number;
    invalidOar: number;
    missingOptions: number;
    missingTopicCode: number;
    samples: Array<{ id: string; issue: string }>;
  };
}

export default function QuestionMirrorPage() {
  const [status, setStatus] = useState<MirrorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const getToken = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    return user.getIdToken();
  };

  const fetchStatus = useCallback(async (autoSync = true) => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/question-mirror?autoSync=${autoSync ? '1' : '0'}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setStatus(data);
      if (data.syncedCount !== undefined && data.syncedCount > 0) {
        setFeedback(`Auto-synced ${data.syncedCount} updated/new question(s) incrementally.`);
      }
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to load mirror status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      if (user) fetchStatus(true);
    });
    return () => unsub();
  }, [fetchStatus]);

  const runAction = async (action: 'sync' | 'init' | 'audit') => {
    setBusyAction(action);
    setFeedback(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/question-mirror', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Action failed');
      setStatus(data);
      if (data.message) setFeedback(data.message);
    } catch (err: any) {
      setFeedback(err?.message || 'Action failed.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
              Zero-Read Local Question Mirror
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              Auto-syncs only changed questions via <code>updatedAt</code> / <code>createdAt</code> so audits cost 0 Firestore reads.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              disabled={busyAction !== null || !status?.initialized}
              onClick={() => runAction('sync')}
            >
              {busyAction === 'sync' ? 'Syncing...' : 'Sync Now'}
            </button>
            <button
              className="btn btn-secondary"
              disabled={busyAction !== null || !status?.initialized}
              onClick={() => runAction('audit')}
            >
              {busyAction === 'audit' ? 'Auditing...' : 'Run 0-Read Audit'}
            </button>
            {status?.hasSnapshot && (
              <button
                className="btn btn-secondary"
                disabled={busyAction !== null}
                onClick={() => runAction('init')}
              >
                {busyAction === 'init' ? 'Seeding...' : 'Seed from Snapshot (0 Reads)'}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div style={{ marginTop: 14, padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--text)' }}>
            {feedback}
          </div>
        )}

        {loading ? (
          <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-muted)' }}>Checking local mirror &amp; auto-syncing...</p>
        ) : !status?.available ? (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--text-muted)' }}>
            {status?.message || 'Local mirror is only accessible on your local workstation (localhost:3000) or via CLI.'}
          </div>
        ) : !status?.initialized ? (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--text)' }}>
            {status?.message}
          </div>
        ) : (
          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Questions Mirrored</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>{status.count?.toLocaleString()}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Local File Size</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>{status.sizeMb} MB</div>
            </div>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Last Synced</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginTop: 6 }}>
                {status.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleString() : '—'}
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Seed Source</div>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', marginTop: 6, wordBreak: 'break-all' }}>
                {status.seededFrom || '—'}
              </div>
            </div>
          </div>
        )}
      </div>

      {status?.audit && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>
            Local Audit Result ({status.audit.totalScanned.toLocaleString()} scanned • {status.audit.firestoreReadsUsed} Firestore reads used)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 14 }}>
            <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13 }}>
              Invalid OAR Answer: <strong>{status.audit.invalidOar}</strong>
            </div>
            <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13 }}>
              Missing Options: <strong>{status.audit.missingOptions}</strong>
            </div>
            <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13 }}>
              Missing Solution: <strong>{status.audit.missingSolution}</strong>
            </div>
            <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13 }}>
              Missing TopicCode: <strong>{status.audit.missingTopicCode}</strong>
            </div>
          </div>
          {status.audit.samples.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              <strong>Sample Issues (first 25):</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {status.audit.samples.map((s, i) => (
                  <li key={i}><code>{s.id}</code> — {s.issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20 }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>
          CLI &amp; Antigravity Protocol (Rule Z)
        </h3>
        <pre style={{ margin: 0, padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 12, overflowX: 'auto', color: 'var(--text)' }}>
{`node scripts/questions-mirror.js sync                # Pull only changed questions
node scripts/questions-mirror.js apply patches.json  # Backup affected IDs + write + sync local mirror
node scripts/questions-mirror.js stats               # Check mirror stats (0 reads)`}
        </pre>
      </div>
    </div>
  );
}
