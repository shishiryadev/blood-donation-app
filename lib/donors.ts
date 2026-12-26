import { select } from './db';
export type Donor = { name: string; type: string; km: number; angle: number; resting: boolean; yes: boolean };

export async function donors(): Promise<Donor[]> {
  const rows = await select<any>('bl_donors?select=name,blood_type,km,angle,resting,says_yes');
  if (rows?.length) return rows.map(r => ({ name: r.name, type: r.blood_type, km: Number(r.km), angle: Number(r.angle), resting: r.resting, yes: r.says_yes }));
  // sample donors, used only if the database cannot be reached
  const names = ['Rohit', 'Neha', 'Imran', 'Kavya', 'Farah', 'Dev', 'Priya', 'Sameer', 'Anita', 'Joel', 'Ritu', 'Arman', 'Sneha', 'Vikram', 'Zoya', 'Harsh', 'Leena', 'Omar', 'Tara', 'Nikhil', 'Isha', 'Ravi', 'Mira', 'Kunal'];
  const types = ['B+', 'O+', 'B-', 'B+', 'O-', 'A+', 'A-', 'O+', 'AB+', 'O-', 'A+', 'B+'];
  return names.map((name, i) => ({ name, type: types[i % 12], km: +(1 + (i * 3.7) % 14).toFixed(1), angle: (i * 137.5) % 360, resting: i % 7 === 3, yes: [0, 4, 7, 9, 12, 14, 16, 19, 21].includes(i) || i % 5 === 1 }));
}
