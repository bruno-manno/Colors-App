import type { TFunction } from 'i18next';
import type { DeltaELabelKey } from '../services/colorComparisonService';

export function translateDeltaELabel(t: TFunction, label: DeltaELabelKey): string {
  switch (label) {
    case 'veryClose':
      return t('comparison.labels.veryClose');
    case 'close':
      return t('comparison.labels.close');
    case 'near':
      return t('comparison.labels.near');
    case 'distant':
      return t('comparison.labels.distant');
  }
}
