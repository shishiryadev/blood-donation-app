import '../components/shared.css';
export const metadata = { title: 'Groundswell: from feedback to roadmap', description: 'Group customer feedback into themes, score them and build a roadmap.' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
