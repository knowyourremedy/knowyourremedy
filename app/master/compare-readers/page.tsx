'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app/AppChrome';
import { supabase } from '@/lib/supabase';
import { masterGradeLabel } from '@/lib/master/gradeLabel';

type Row = {
  id: string;
  createdAt: string;
  upc: string;
  storedInactiveLines: string[];
  hasFront: boolean;
  hasIngredients: boolean;
};

type Reader = {
  model: string;
  ok: boolean;
  status: number | null;
  error: string | null;
  note: string | null;
  ms: number;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number } | null;
  read: { inactiveLines: string[]; unclear: string[] } | null;
  instantGrade: {
    verdict: string | null;
    retake: boolean;
    notInDb: string[];
    unsettled: string[];
    matched: string[];
  } | null;
};

type CompareResult = {
  id: string;
  createdAt: string;
  upc: string;
  storedInactiveLines: string[];
  readers: Reader[];
  error?: string;
};

type EnvStatus = { openai: boolean; xai: boolean; supabaseAdmin: boolean };

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function join(values: string[] | undefined): string {
  if (!values || values.length === 0) return '—';
  return values.join('; ');
}

function gradeText(reader: Reader): string {
  const grade = reader.instantGrade;
  if (!grade) return reader.error || '—';
  const parts = [
    grade.retake ? 'retake' : masterGradeLabel(grade.verdict),
    grade.notInDb.length ? `not in db: ${grade.notInDb.join(', ')}` : '',
    grade.unsettled.length ? `unsettled: ${grade.unsettled.join(', ')}` : '',
    grade.matched.length ? `matched: ${grade.matched.join(', ')}` : '',
  ].filter(Boolean);
  return parts.join(' · ');
}

export default function CompareReadersPage() {
  const [gate, setGate] = useState<'checking' | 'denied' | 'ready'>('checking');
  const [envStatus, setEnvStatus] = useState<EnvStatus | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [results, setResults] = useState<CompareResult[]>([]);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [error, setError] = useState('');
  const resultsJson = JSON.stringify(results, null, 2);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await accessToken();
        if (!token) {
          if (!cancelled) setGate('denied');
          return;
        }
        const response = await fetch(`/api/master/compare-readers${window.location.search.includes('species=dog') ? '?species=dog' : ''}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
          if (!cancelled) setGate('denied');
          return;
        }
        const text = await response.text();
        let payload: { ok?: boolean; envStatus?: EnvStatus; rows?: Row[]; error?: string } | null = null;
        try {
          payload = JSON.parse(text) as { ok?: boolean; envStatus?: EnvStatus; rows?: Row[]; error?: string };
        } catch {
          payload = null;
        }
        if (cancelled) return;
        if (!payload || !response.ok || !payload.ok) {
          setError(payload?.error || 'The photo list could not be loaded.');
          setGate('ready');
          return;
        }
        setEnvStatus(payload.envStatus ?? null);
        setRows(payload.rows ?? []);
        setGate('ready');
      } catch {
        if (!cancelled) {
          setError('The photo list could not be loaded.');
          setGate('ready');
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  function errorCard(row: Row, message: string): CompareResult {
    return {
      id: row.id,
      createdAt: row.createdAt,
      upc: row.upc,
      storedInactiveLines: row.storedInactiveLines,
      readers: [],
      error: message,
    };
  }

  async function runOne(row: Row, token: string): Promise<CompareResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 65_000);
    try {
      const response = await fetch('/api/master/compare-readers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowId: row.id }),
        signal: controller.signal,
      });
      const text = await response.text();
      let payload: (CompareResult & { ok?: boolean; error?: string }) | null = null;
      try {
        payload = JSON.parse(text) as CompareResult & { ok?: boolean; error?: string };
      } catch {
        payload = null;
      }
      if (!payload || !response.ok || !payload.ok || !Array.isArray(payload.readers)) {
        return errorCard(row, payload?.error || `The comparison failed (${response.status || 'network'}).`);
      }
      return payload;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return errorCard(row, 'Timed out after 65s');
      return errorCard(row, 'The comparison could not be reached.');
    } finally {
      clearTimeout(timer);
    }
  }

  async function runRows(targets: Row[]) {
    const token = await accessToken();
    if (!token) {
      setGate('denied');
      return;
    }
    setBusy(true);
    setCopyState('idle');
    setError('');
    const next = results.filter((item) => !targets.some((row) => row.id === item.id));
    try {
      for (let index = 0; index < targets.length; index += 1) {
        setProgress(`${index + 1}/${targets.length}`);
        const result = await runOne(targets[index], token);
        next.push(result);
        setResults([...next]);
      }
    } finally {
      setProgress('');
      setBusy(false);
    }
  }

  function markCopied() {
    setCopyState('copied');
    window.setTimeout(() => setCopyState((current) => (current === 'copied' ? 'idle' : current)), 2000);
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(resultsJson);
      markCopied();
      return;
    } catch {
      /* Mobile browsers often block clipboard.writeText. Fall through. */
    }
    const area = document.createElement('textarea');
    area.value = resultsJson;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.focus();
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    } finally {
      document.body.removeChild(area);
    }
    if (copied) markCopied();
    else setCopyState('failed');
  }

  if (gate === 'checking') {
    return <AppShell active="master"><main style={pageStyle}><p>Checking sign-in…</p></main></AppShell>;
  }
  if (gate === 'denied') {
    return <AppShell active="master"><main style={pageStyle}><p>Master sign-in required</p></main></AppShell>;
  }

  return (
    <AppShell active="master">
    <main style={pageStyle}>
      <h1 style={{ fontFamily: 'var(--font-playfair), serif', fontWeight: 500, fontSize: '1.8rem' }}>
        Label reader comparison
      </h1>
      <p style={{ color: '#5c574e' }}>Photos only. The live scanner uses grok-4.3.</p>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <Pill label="OpenAI ready" on={Boolean(envStatus?.openai)} />
        <Pill label="xAI ready" on={Boolean(envStatus?.xai)} />
        <Pill label="Storage ready" on={Boolean(envStatus?.supabaseAdmin)} />
      </div>
      <button type="button" style={primaryButton} disabled={busy || rows.length === 0} onClick={() => runRows(rows)}>
        Run comparison on all saved photos
      </button>
      {progress ? <p>Running {progress}</p> : null}
      {error ? <p style={{ color: '#8a3b32' }}>{error}</p> : null}
      {rows.length === 0 ? <p>No saved front and ingredients photo sets.</p> : null}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {rows.map((row) => (
          <li key={row.id} style={{ marginBottom: '0.6rem' }}>
            <button type="button" style={rowButton} disabled={busy} onClick={() => runRows([row])}>
              Run {row.upc || row.id}
            </button>
            <span style={{ marginLeft: '0.6rem', color: '#5c574e' }}>{row.createdAt}</span>
          </li>
        ))}
      </ul>
      {results.length > 0 ? (
        <div>
          <button type="button" style={primaryButton} onClick={copyJson}>
            {copyState === 'copied' ? 'Copied!' : copyState === 'failed' ? 'Copy failed — select below' : 'Copy JSON results'}
          </button>
          {copyState === 'failed' ? (
            <details open style={{ marginTop: '0.8rem' }}>
              <summary>Comparison JSON</summary>
              <textarea
                readOnly
                value={resultsJson}
                aria-label="Comparison JSON"
                style={{ display: 'block', width: '100%', minHeight: '12rem', marginTop: '0.4rem', fontFamily: 'ui-monospace, monospace', fontSize: '0.8rem' }}
              />
            </details>
          ) : null}
        </div>
      ) : null}
      {results.map((result) => (
        <section key={result.id} style={{ marginTop: '1.5rem', overflowX: 'auto' }}>
          <h2 style={{ fontSize: '1.05rem' }}>{result.upc || result.id}</h2>
          <p style={{ margin: '0.2rem 0 0.6rem', color: '#5c574e' }}>{result.createdAt}</p>
          {result.error ? <p style={{ color: '#8a3b32' }}>{result.error}</p> : null}
          <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.92rem' }}>
            <thead>
              <tr>
                {['Reader', 'Inactive lines', 'Unclear', 'Instant grade', 'ms', 'Tokens'].map((heading) => (
                  <th key={heading} style={cell}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={cell}>Stored read</td>
                <td style={cell}>{join(result.storedInactiveLines)}</td>
                <td style={cell}>—</td>
                <td style={cell}>—</td>
                <td style={cell}>—</td>
                <td style={cell}>—</td>
              </tr>
              {result.readers.map((reader) => (
                <tr key={reader.model}>
                  <td style={cell}>{reader.model}{reader.note ? ` (${reader.note})` : ''}</td>
                  <td style={cell}>{join(reader.read?.inactiveLines)}</td>
                  <td style={cell}>{join(reader.read?.unclear)}</td>
                  <td style={cell}>{gradeText(reader)}</td>
                  <td style={cell}>{reader.ms}</td>
                  <td style={cell}>{reader.usage ? reader.usage.total_tokens : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
    </AppShell>
  );
}

function Pill({ label, on }: { label: string; on: boolean }) {
  return (
    <span style={{
      borderRadius: '999px',
      padding: '0.25rem 0.7rem',
      background: on ? '#e5f2ea' : '#f3e6e2',
      color: on ? '#1f6b45' : '#8a3b32',
      fontSize: '0.85rem',
    }}
    >
      {label}: {on ? 'yes' : 'no'}
    </span>
  );
}

const pageStyle = { padding: '0.35rem 0.75rem 2.5rem' };
const primaryButton = {
  background: '#2d4a3e',
  color: '#fff',
  border: 0,
  borderRadius: '999px',
  padding: '0.7rem 1.1rem',
  fontSize: '1rem',
  cursor: 'pointer',
};
const rowButton = {
  background: 'transparent',
  color: '#2d4a3e',
  border: '1px solid #2d4a3e',
  borderRadius: '999px',
  padding: '0.35rem 0.8rem',
  cursor: 'pointer',
};
const cell = { borderBottom: '1px solid #e6e0d6', textAlign: 'left' as const, padding: '0.4rem 0.5rem', verticalAlign: 'top' as const };
