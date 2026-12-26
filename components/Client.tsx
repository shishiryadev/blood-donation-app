'use client';
import dynamic from 'next/dynamic';
// the screens read the URL and motion settings, so they render in the browser only
const App = dynamic(() => import('./App'), { ssr: false, loading: () => <p style={{ padding: 32 }}>Loading…</p> });
export default function Client(props: any) { return <App {...props} />; }
