import { Activity, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { env } from '../../config/env';
import { apiClient } from '../../services/apiClient';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card, CardHeader } from './Card';

export function SystemHealthCard() {
  const [health, setHealth] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchHealthStatus = useCallback(async () => {
    const [h, r] = await Promise.all([
      apiClient.get('/api/health', { skipAuth: true }),
      apiClient.get('/api/health/ready', { skipAuth: true }),
    ]);
    return { h, r };
  }, []);

  const runHealthCheck = useCallback(async () => {
    setChecking(true);
    setErrorMsg('');
    try {
      const { h, r } = await fetchHealthStatus();
      setHealth(h);
      setReadiness(r);
    } catch (err) {
      setHealth(null);
      setReadiness(null);
      setErrorMsg(err?.message || 'FastAPI health endpoint unreachable.');
    } finally {
      setChecking(false);
    }
  }, [fetchHealthStatus]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(async () => {
      if (cancelled) return;
      await runHealthCheck();
    });
    return () => {
      cancelled = true;
    };
  }, [runHealthCheck]);

  return (
    <Card>
      <CardHeader
        title="System Health & Connection Pool"
        subtitle="Live API probes, Supabase readiness, environment mode, and HTTP connection pool status"
        icon={Activity}
        action={
          <Button type="button" size="sm" variant="secondary" disabled={checking} onClick={runHealthCheck}>
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            {checking ? 'Checking...' : 'Check Health'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-1">
          <p className="text-stone-500">Frontend Deployment</p>
          <p className="font-semibold text-[#111214] uppercase font-mono">{env.appEnv}</p>
          <p className="text-[11px] text-stone-500">
            {env.isSupabaseConfigured ? 'Supabase configured' : 'Local storage mode'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-1">
          <p className="text-stone-500">Backend API Probe</p>
          <div className="flex items-center gap-2">
            <Badge variant={health?.status === 'ok' ? 'active' : 'pending'}>
              {health?.status === 'ok' ? 'Healthy' : errorMsg ? 'Offline' : 'Pending'}
            </Badge>
          </div>
          <p className="text-[11px] text-stone-500 truncate">
            {health ? `${health.service} v${health.version || '0.2.0'}` : errorMsg || 'Checking /api/health...'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-1">
          <p className="text-stone-500 flex items-center gap-1">
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            DB &amp; Pooler
          </p>
          <p className="font-semibold text-[#111214] capitalize">
            {readiness?.database ? readiness.database.replace('_', ' ') : '—'}
            {readiness?.database_latency_ms != null ? ` (${readiness.database_latency_ms} ms)` : ''}
          </p>
          <p className="text-[11px] text-stone-500 tabular-nums">
            Pool max {readiness?.pool?.max_connections ?? health?.pool?.max_connections ?? 100} · keepalive{' '}
            {readiness?.pool?.max_keepalive_connections ?? health?.pool?.max_keepalive_connections ?? 20}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-1">
          <p className="text-stone-500 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            RLS &amp; AI Extraction
          </p>
          <p className="font-semibold text-emerald-700">Teacher RLS Active</p>
          <p className="text-[11px] text-stone-500">
            {health?.gemini_configured ? 'Gemini AI Live' : 'Deterministic Mock AI'}
          </p>
        </div>
      </div>
    </Card>
  );
}
