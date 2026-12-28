'use client';
import { Gate } from './eco/cloud';
import Screens from './eco/screens';
import './eco/eco.css';
import './eco/cloud.css';

const intro = { app: 'Groundswell' as const, theme: 'groundswell', promise: 'Turn customer comments into a roadmap you can defend.', steps: ['Add feedback', 'Score the themes', 'Record the decision'], color: '#5b34b5', aurora: '#c9b6ff' };
export default function App(p: { url: string; dbKey: string }) {
  return <Gate {...p} intro={intro}><Screens /></Gate>;
}
