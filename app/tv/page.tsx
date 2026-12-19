import { redirect } from 'next/navigation'
export const metadata = { title: 'سميع لشاشات العرض' }
// The original Samee3 now runs on TVs (D-pad focus, 10-foot layout, lite
// mode for old Android). The separate stripped TV version is retired.
export default function TelevisionPage() { redirect('/?tv=1') }
