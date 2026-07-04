// app/page.tsx — redirect to admin
import { redirect } from 'next/navigation';
export default function RootPage() {
  redirect('/login');
}
