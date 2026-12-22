import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { type Option } from '@/components/dropdown';
import { BooleanField, FormButtonGroup, FormFieldGroup, OptionsField, StringField } from '@/components/form';
import { languages } from '@/i18n/languages';
import { authStore, UserRole } from '@/stores/auth';
import { dashboardsStore } from '@/stores/dashboards';
import { Theme, themes, uiStore } from '@/stores/ui';

export const CommonSettings = observer(() => {
  const { t, i18n } = useTranslation();
  const [showSystemDevices, setShowSystemDevices] = useState((localStorage['show-system-devices'] || 'no') === 'yes');
  const [showPageInTitle, setShowPageInTitle] = useState(uiStore.showPageInTitle);
  const [language, setLanguage] = useState(i18n.language);
  const [theme, setTheme] = useState<Theme>(uiStore.theme);
  const [description, setDescription] = useState('');

  useEffect(() => {
    setDescription(dashboardsStore.description ?? '');
  }, [dashboardsStore.description]);

  const languageOptions: Option<string>[] = languages.map(({ code, label }) => ({ label, value: code }));

  const themeLabels: Record<Theme, string> = {
    [Theme.Light]: t('web-ui-settings.labels.theme-light'),
    [Theme.Dark]: t('web-ui-settings.labels.theme-dark'),
    [Theme.System]: t('web-ui-settings.labels.theme-system'),
    [Theme.Bootstrap]: 'Bootstrap',
  };
  const themeOptions: Option<Theme>[] = themes.map((value) => ({ label: themeLabels[value], value }));

  const applyHandler = async () => {
    localStorage.setItem('show-system-devices', showSystemDevices ? 'yes' : 'no');
    uiStore.setShowPageInTitle(showPageInTitle);
    // Storing an unchanged, possibly browser-detected, language would stop following the browser.
    if (language !== i18n.language) {
      localStorage.setItem('language', language);
      await i18n.changeLanguage(language);
    }
    uiStore.setTheme(theme);
    dashboardsStore.setDescription(description);
  };

  return (
    <FormFieldGroup heading={t('web-ui-settings.labels.common-settings')}>
      {languages.length > 1 && (
        <OptionsField
          title={t('web-ui-settings.labels.language')}
          value={language}
          options={languageOptions}
          onChange={setLanguage}
        />
      )}

      {themes.length > 1 && (
        <OptionsField
          title={t('web-ui-settings.labels.theme')}
          value={theme}
          options={themeOptions}
          onChange={setTheme}
        />
      )}

      {authStore.hasRights(UserRole.Operator) && (
        <StringField
          title={t('web-ui-settings.labels.name')}
          description={t('web-ui-settings.labels.name-description')}
          value={description}
          onChange={(val: string) => setDescription(val)}
        />
      )}

      <BooleanField
        title={t('web-ui-settings.labels.show-page-in-title')}
        value={showPageInTitle}
        onChange={setShowPageInTitle}
      />

      <BooleanField
        title={t('web-ui-settings.labels.show-system-devices')}
        value={showSystemDevices}
        onChange={setShowSystemDevices}
      />

      <FormButtonGroup>
        <Button
          label={t('common.buttons.apply')}
          onClick={applyHandler}
        />
      </FormButtonGroup>
    </FormFieldGroup>
  );
});
