import {restoreCampaign} from './migrate';
import type {CampaignState} from '../domain/types';

export function exportSaveJson(state: CampaignState): string {
  return JSON.stringify({app: 'ashen-oath', exportedAt: new Date().toISOString(), save: state}, null, 2);
}

export function parseSaveJson(rawText: string): CampaignState | null {
  try {
    const parsed = JSON.parse(rawText);
    const payload = parsed && typeof parsed === 'object' && 'save' in parsed ? parsed.save : parsed;
    return restoreCampaign(payload, null);
  } catch {
    return null;
  }
}

export function downloadSaveFile(state: CampaignState, label = 'ashen-oath-save'): void {
  const blob = new Blob([exportSaveJson(state)], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${label}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
