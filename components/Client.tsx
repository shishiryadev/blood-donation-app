'use client';
import dynamic from 'next/dynamic';
// sign-in state lives in the browser, so the screens render there only
const App = dynamic(() => import('./App'), { ssr: false, loading: () => <p style={{ padding: 32 }}>Loading…</p> });
export default function Client(props: { url?: string; dbKey?: string }) {
  if (!props.url || !props.dbKey) return <p style={{ padding: 32 }}>This app is not configured yet. Set the database environment variables.</p>;
  return <App url={props.url} dbKey={props.dbKey} />;
}
