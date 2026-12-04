import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/alert';
import type { Option } from '@/components/dropdown';
import { devicesStore } from '@/stores/devices';
import { findType } from '@/stores/integrations/device-configurator';
import type { UnitRolesProps } from '../types';
import { fits } from '../units';
import { roleLabel, UNESCAPED } from '../utils';
import { RoleSelect } from './role-select';

// Role channels of new device rows; the own device's channels are listed first.
export const UnitRoles = observer(({ rows, deviceId, onBind }: UnitRolesProps) => {
  const { t } = useTranslation();
  const all = devicesStore.filteredTopics;
  const isOwn = (group: Option<string>) => 'options' in group
    && group.options.some((option) => String(option.value).startsWith(`${deviceId}/`));
  const options = [
    ...all.filter(isOwn).map((group) => ({
      ...group, label: `${group.label} · ${t('configurator.labels.this-device')}`,
    })),
    ...all.filter((group) => !isOwn(group)),
  ];

  return rows.map((row, at) => (
    <div key={at} className="configurator-wbRoles">
      {rows.length > 1 && <span className="configurator-choiceLabel">{row.name}</span>}
      {findType(row.type).roles
        .filter(([role, isRequired]) => isRequired || row.bind[role])
        .map(([role, isRequired]) => {
          const cell = row.bind[role] ? devicesStore.cells.get(row.bind[role]) : null;
          return (
            <div key={role}>
              <RoleSelect
                role={role}
                isRequired={isRequired}
                options={options}
                value={row.bind[role]}
                onChange={(key) => onBind(at, role, key)}
              />
              {cell && !fits(cell, role) && (
                <Alert variant="warn" size="small" className="configurator-alertInline">
                  {t('configurator.labels.role-mismatch', { ...UNESCAPED, role: roleLabel(role) })}
                </Alert>
              )}
            </div>
          );
        })}
    </div>
  ));
});
