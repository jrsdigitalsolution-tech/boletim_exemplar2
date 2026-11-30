import { CheckCircle2, CircleDashed, Clock3, FilePen, FileCheck2, Archive, RotateCcw, History, type LucideIcon } from 'lucide-react';
import { reportCardStateLabels, type ReportCardState } from '@semear/contracts';
import type { Tone } from '@semear/ui';

export const stateUi: Record<ReportCardState, { tone: Tone; icon: LucideIcon; label: string }> = {
  DRAFT: { tone: 'neutral', icon: CircleDashed, label: reportCardStateLabels.DRAFT },
  IN_PROGRESS: { tone: 'info', icon: FilePen, label: reportCardStateLabels.IN_PROGRESS },
  AWAITING_REVIEW: { tone: 'warning', icon: Clock3, label: reportCardStateLabels.AWAITING_REVIEW },
  RETURNED: { tone: 'danger', icon: RotateCcw, label: reportCardStateLabels.RETURNED },
  APPROVED: { tone: 'success', icon: CheckCircle2, label: reportCardStateLabels.APPROVED },
  PUBLISHED: { tone: 'success', icon: FileCheck2, label: reportCardStateLabels.PUBLISHED },
  RECTIFIED: { tone: 'info', icon: History, label: reportCardStateLabels.RECTIFIED },
  ARCHIVED: { tone: 'neutral', icon: Archive, label: reportCardStateLabels.ARCHIVED },
};
