import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function ExpiredWarningBanner({ busy, onSwitch }: { busy: boolean; onSwitch: () => void }) {
  return <Card role="status" className="border-amber-500/40 bg-amber-50/60"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
    <p className="text-sm">Gói trả phí đã hết hạn. Hãy chuyển sang gói miễn phí để tiếp tục.</p>
    <Button size="sm" disabled={busy} onClick={onSwitch}>{busy ? 'Đang chuyển gói…' : 'Chuyển sang gói miễn phí'}</Button>
  </CardContent></Card>;
}
