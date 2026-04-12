import type { MeetingResponse, MeetingSummary } from '@meetflow/shared-types';
import type { TranscriptSegment } from '../lib/api';

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function formatMeetingAsMarkdown(
  meeting: MeetingResponse,
  summary: MeetingSummary | null,
  transcript: TranscriptSegment[],
  actionItemChecked?: boolean[],
): string {
  const lines: string[] = [];
  const date = new Date(meeting.created_at).toISOString().slice(0, 10);

  lines.push(`# ${meeting.title}`);
  lines.push('');
  lines.push(`- date: ${date}`);
  lines.push(`- language: ${meeting.language === 'ko' ? 'Korean' : 'English'}`);
  lines.push(`- status: ${meeting.status}`);
  lines.push('');

  if (summary) {
    lines.push('## Summary');
    lines.push('');
    lines.push(summary.summary);
    lines.push('');

    if (summary.decisions.length > 0) {
      lines.push('## Decisions');
      lines.push('');
      for (const d of summary.decisions) {
        lines.push(`- ${d}`);
      }
      lines.push('');
    }

    if (summary.action_items.length > 0) {
      lines.push('## Action Items');
      lines.push('');
      for (let i = 0; i < summary.action_items.length; i++) {
        const checked = actionItemChecked?.[i] ?? false;
        lines.push(`- [${checked ? 'x' : ' '}] ${summary.action_items[i]}`);
      }
      lines.push('');
    }
  }

  if (transcript.length > 0) {
    lines.push('## Transcript');
    lines.push('');
    for (const seg of transcript) {
      const time = formatMs(seg.start_ms);
      const speaker = seg.speaker_label ?? '';
      lines.push(`[${time}] ${speaker ? speaker + ': ' : ''}${seg.text}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadAsFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
