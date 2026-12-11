import { Box } from 'lucide-react';

export function Empty({ text = 'Henüz kayıt bulunmuyor.' }: { text?: string }) {
  return (
    <div className="empty" role="status">
      <Box aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}
