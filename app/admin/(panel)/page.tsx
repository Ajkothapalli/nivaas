import { redirect } from 'next/navigation'

// The dashboard lands here in Phase 2.
export default function AdminHome() {
  redirect('/admin/properties')
}
