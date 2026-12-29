import {
  Dropdown,
  MAX_MOBILE_WIDTH,
  type Option,
  SearchBar,
  Table,
  TableCell,
  TableRow,
  ToggleButton,
} from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { type FormStore } from '@/components/json-editor/forms';
import {
  REGISTER_TYPE_SELECTIONS,
  type RegisterType,
  type RegisterTypeSelection,
} from '@/pages/settings/configs/mbgate/stores/types';
import { getRegisterAddress, getRegisterEntries } from './entries';
import { RegisterDrawer } from './register-drawer';
import { RegisterRow } from './register-row';
import type { RegistersFormProps } from './types';
import './styles.css';

export const RegistersForm = observer(({ store, isAllConfigured, onAdd }: RegistersFormProps) => {
  const { t } = useTranslation();
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<RegisterType | null>(null);
  const [editedItem, setEditedItem] = useState<FormStore | null>(null);

  const entries = getRegisterEntries(store);
  const editedEntry = entries.find(({ item }) => item === editedItem);
  const visibleEntries = entries.filter(({ type, topic, item }) =>
    (!typeFilter || type === typeFilter)
    && `${topic} ${getRegisterAddress(item)}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const addMenuOptions: Option<RegisterTypeSelection>[] = REGISTER_TYPE_SELECTIONS.map((value) => ({
    value,
    label: t(`mbgate.labels.register-types.${value}`),
  }));

  const renderFilter = (type: RegisterType | null, label: string) => (
    <ToggleButton
      key={label}
      label={label}
      enabled={typeFilter === type}
      aria-pressed={typeFilter === type}
      onClick={() => setTypeFilter(type)}
    />
  );

  return (
    <div className="mbgate-registers">
      <div className="mbgate-registersToolbar">
        {!!entries.length && (
          <div className="mbgate-registersFilters" role="group" aria-label={t('mbgate.labels.filter')}>
            {renderFilter(null, t('mbgate.labels.all'))}
            {(Object.keys(store.params) as RegisterType[]).map((type) => (
              renderFilter(type, t(`mbgate.labels.type-filters.${type}`))
            ))}
          </div>
        )}
        <div className="mbgate-registersActions">
          {!!entries.length && (
            <SearchBar value={query} placeholder={t('mbgate.labels.search-register')} onChange={setQuery} />
          )}
          {isAllConfigured ? (
            <span className="mbgate-registersHint">{t('mbgate.labels.no-controls')}</span>
          ) : (
            <Dropdown
              value={null}
              options={addMenuOptions}
              placeholder={t('mbgate.buttons.add')}
              ariaLabel={t('mbgate.buttons.add')}
              isButton
              menuMaxWidth
              onChange={(option: Option<RegisterTypeSelection>) => option?.value && onAdd(option.value)}
            />
          )}
        </div>
      </div>
      <div className="sr-only" role="status">
        {!!query && t('mbgate.labels.found', { number: visibleEntries.length })}
      </div>
      {visibleEntries.length ? (
        <Table className="mbgate-registersTable" isWithoutGap>
          <TableRow isHeading>
            <TableCell><span className="sr-only">{t('mbgate.labels.columns.enabled')}</span></TableCell>
            <TableCell>{t('mbgate.labels.columns.channel')}</TableCell>
            {!isMobile && <TableCell>{t('mbgate.labels.columns.type')}</TableCell>}
            <TableCell>{t('mbgate.labels.columns.address')}</TableCell>
            {!isMobile && <TableCell>{t('mbgate.labels.columns.data')}</TableCell>}
            <TableCell><span className="sr-only">{t('common.buttons.edit')}</span></TableCell>
          </TableRow>
          {visibleEntries.map((entry) => (
            <RegisterRow
              key={`${entry.type} ${entry.registers.items.indexOf(entry.item)}`}
              entry={entry}
              isMobile={isMobile}
              onEdit={() => setEditedItem(entry.item)}
            />
          ))}
        </Table>
      ) : (
        <div className="mbgate-registersEmpty">
          {t(entries.length ? 'common.labels.empty-search' : 'mbgate.labels.no-channels')}
        </div>
      )}
      {editedEntry && <RegisterDrawer entry={editedEntry} onClose={() => setEditedItem(null)} />}
    </div>
  );
});
