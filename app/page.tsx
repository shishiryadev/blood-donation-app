import Client from '../components/Client';
export const dynamic = 'force-dynamic';
export default function Page() {
  // both values are meant for browsers; database rules decide what each signed-in person can reach
  return <Client url={process.env.SUPABASE_URL} dbKey={process.env.SUPABASE_PUBLISHABLE_KEY} />;
}
