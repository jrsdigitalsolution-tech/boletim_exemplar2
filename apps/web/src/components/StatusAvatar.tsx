import type { LucideIcon } from 'lucide-react';
import { Avatar, cx, type Tone } from '@semear/ui';
import s from './StatusAvatar.module.css';

/**
 * Avatar com selo de status no canto (padrão de apps nativos): o status vira ícone colorido em vez de
 * etiqueta de texto. O rótulo continua disponível para leitores de tela.
 */
export function StatusAvatar({ name, seed, size = 44, tone, icon: Icon, label }: { name: string; seed: string; size?: number; tone: Tone; icon: LucideIcon; label: string }) {
  return (
    <span className={s.wrap}>
      <Avatar name={name} seed={seed} size={size} />
      <span className={cx(s.badge, s[`tone-${tone}`])} style={{ width: Math.round(size * 0.42), height: Math.round(size * 0.42) }} aria-hidden>
        <Icon size={Math.round(size * 0.24)} strokeWidth={2.6} />
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
