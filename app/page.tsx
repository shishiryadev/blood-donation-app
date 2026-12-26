import Client from '../components/Client';
import { donors } from '@/lib/donors';
export const revalidate = 300;
export default async function Page() { return <Client donors={await donors()} />; }
