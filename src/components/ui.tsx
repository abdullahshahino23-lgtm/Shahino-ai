import React from 'react';
import { Link } from 'react-router-dom';
export function Page({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return <div className="page"><div className="page-head"><h1>{title}</h1><div className="row">{actions}</div></div>{children}</div>;
}
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) { return <div className={`card ${className}`}>{children}</div>; }
export function Empty({ text }: { text: string }) { return <div className="empty">{text}</div>; }
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
export function Stat({ label, value, to }: { label: string; value: React.ReactNode; to?: string }) {
  const content = <><span>{label}</span><strong>{value}</strong></>;
  return to ? <Link className="stat stat-link" to={to}>{content}</Link> : <div className="stat">{content}</div>;
}
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = React.useState<T | null>(null); const [error, setError] = React.useState(''); const [loading, setLoading] = React.useState(true);
  const run = React.useCallback(async () => { setLoading(true); try { setData(await fn()); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'حدث خطأ'); } setLoading(false); }, deps);
  React.useEffect(() => { void run(); }, [run]);
  return { data, error, loading, reload: run };
}
