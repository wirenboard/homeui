import { type TFunction } from 'i18next';
import {
  type ArrayStore,
  type BooleanStore,
  type FormStore,
  type NumberStore,
  type OptionsStore,
  type StringStore,
} from '@/components/json-editor/forms';
import { type RegisterType } from '@/pages/settings/configs/mbgate/stores/types';
import type { RegisterEntry } from './types';

const collator = new Intl.Collator(undefined, { numeric: true });

export const getRegisterEntries = (store: FormStore): RegisterEntry[] =>
  Object.entries(store.params as unknown as Record<RegisterType, ArrayStore>)
    .flatMap(([type, registers]) => registers.items.map((item) => ({
      type: type as RegisterType,
      topic: (item.params.topic as StringStore).value,
      item,
      registers,
    })))
    .sort((a, b) => collator.compare(a.topic, b.topic));

export const splitTopic = (topic: string) => {
  const [device, ...control] = topic.split('/');
  return { device, control: control.join('/') };
};

export const getRegisterAddress = ({ params }: FormStore) =>
  [params.unitId, params.address].map((param: NumberStore) => param.value).join(' : ');

export const getDataDescription = ({ params }: FormStore, t: TFunction) => {
  if (!params.format) {
    return t('mbgate.labels.data.bit');
  }
  const format = params.format as unknown as OptionsStore;
  const size = (params.size as NumberStore).value;
  const scale = (params.scale as NumberStore)?.value;
  return [
    format.selectedOption?.label,
    // A cleared field has an empty string instead of a number
    Number.isInteger(size)
      && t(format.value === 'varchar' ? 'mbgate.labels.data.registers' : 'mbgate.labels.data.bytes', { count: size }),
    Number.isFinite(scale) && scale !== 1 && `×${scale}`,
    ...[params.byteswap, params.wordswap].map((param: BooleanStore) => param?.value && param.name.toLowerCase()),
  ].filter(Boolean).join(', ');
};
