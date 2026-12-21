import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { IconButton, Modal } from '@semear/ui';

/** Celular: um "i" que abre o texto de apoio. Some no computador e na impressão, onde o texto aparece por extenso. */
export function InfoTip({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton className="mobile-only no-print" label={title} size="sm" icon={<Info aria-hidden size={16} />} onPress={() => setOpen(true)} />
      <Modal isOpen={open} onOpenChange={setOpen} title={title} size="sm">
        <p>{children}</p>
      </Modal>
    </>
  );
}
