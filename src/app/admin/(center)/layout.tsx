import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminShell } from '@/features/admin/AdminShell';
import { staffDoor } from '@/features/admin/links';
import { staffHere } from '@/server/here';

export default async function Layout({ children }: { children: ReactNode }) {
  const desk = await staffHere();
  if (!desk) redirect(staffDoor);
  return <AdminShell desk={desk}>{children}</AdminShell>;
}
