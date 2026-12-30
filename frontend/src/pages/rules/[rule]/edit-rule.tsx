import { Button, Tag } from '@wirenboard/ui-kit';
import { DangerIcon, WarnIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { documentation } from '@/common/links';
import { CodeEditor } from '@/components/code-editor';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { rulesStore } from '@/stores/rules';
import { EditorErrorCode } from '@/stores/rules/types';
import { useAsyncAction } from '@/utils/async-action';
import { usePreventLeavePage } from '@/utils/prevent-page-leave';
import { useRuleEditor } from './use-rule-editor';
import './styles.css';

const EditRulePage = observer(() => {
  const { t, i18n } = useTranslation();
  const { rule } = rulesStore;
  const { setIsDirty } = usePreventLeavePage();
  const [isLoading, setIsLoading] = useState(true);
  const [pageLoadError, setPageLoadError] = useState(null);
  const params = useParams();
  const navigate = useNavigate();
  const [isEditingTitle, setIsEditingTitle] = useState(!params['*']);
  const path = params['*'] ?? '';
  const { extensions, problemsCount, setView, toggleProblems } = useRuleEditor({
    path,
    fileName: rule.name,
    // After the navigation the store holds the previous rule for a while
    isLoaded: !isLoading && rule.initName === path,
  });

  const errors = useMemo(() => {
    if (pageLoadError) {
      return [{ code: 404 }];
    } else if (rule.error) {
      return [{ variant: 'danger', text: rule.error.message }];
    } else {
      return [];
    }
  }, [pageLoadError, rule.error]);

  useEffect(() => {
    if (!params['*']) {
      rulesStore.resetRule();
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    rulesStore.load(params['*'])
      .then(() => {
        setIsLoading(false);
      })
      .catch((err) => {
        if (err.data === 'EditorError') {
          setPageLoadError(404);
          setIsLoading(false);
        }
      });
  }, [params['*']]);

  const [save, isSaving] = useAsyncAction(async () => {
    const initRuleName = rule.initName;
    try {
      if (rule.initName !== rule.name) {
        await rulesStore.checkIsNameUnique(rule.name);
      }
      const savedRuleName = await rulesStore.save(rule);
      setIsDirty(false);
      if (!params['*']) {
        const encoded = savedRuleName.split('/').map(encodeURIComponent).join('/');
        return navigate(`/rules/${encoded}`, { replace: true });
      } else if (initRuleName !== rule.name) {
        const path = await rulesStore.rename(initRuleName, rule.name);
        const encoded = path.split('/').map(encodeURIComponent).join('/');
        return navigate(`/rules/${encoded}`, { replace: true });
      }
      setIsEditingTitle(false);
    } catch (err) {
      if (err.message === 'file-exists') {
        rulesStore.setRuleError(t('rules.errors.exists'));
      } else if (err.code === EditorErrorCode.HiddenFile) {
        rulesStore.setRuleError(t('rules.errors.dot-name'));
      } else if (err.code === EditorErrorCode.OutsideDir) {
        rulesStore.setRuleError(t('rules.errors.outside-dir'));
      } else {
        rulesStore.setRuleError(err.message || String(err));
      }
    }
  });

  return (
    <PageLayout
      title={rule.name}
      infoLink={documentation[i18n.language]?.rule}
      hasRights={authStore.hasRights(UserRole.Admin)}
      isLoading={isLoading}
      isEditingTitle={isEditingTitle}
      editingTitlePlaceholder={t('rules.labels.title-placeholder')}
      errors={errors}
      titleArea={!rule.enabled && <Tag variant="gray">{t('rules.labels.inactive')}</Tag>}
      actions={
        <>
          {!!problemsCount.total && (
            <Button
              className={classNames('editRule-problems', {
                'editRule-problemsWarning': !problemsCount.errors,
              })}
              variant={problemsCount.errors ? 'danger' : 'warn'}
              icon={problemsCount.errors ? DangerIcon : WarnIcon}
              label={t('rules.buttons.problems', { count: problemsCount.total })}
              isOutlined
              onClick={toggleProblems}
            />
          )}
          <Button
            label={t('rules.buttons.save')}
            disabled={!rule.name}
            isLoading={isSaving}
            onClick={save}
          />
        </>
      }
      stickyHeader
      onTitleChange={(title) => rulesStore.setRuleName(title)}
      onTitleEditEnable={() => setIsEditingTitle(!isEditingTitle)}
    >
      <div className="editRule-container">
        <CodeEditor
          text={rule.content}
          errorLines={rule.error?.errorLine ? [rule.error.errorLine] : null}
          autoFocus={!!params['*']}
          extensions={extensions}
          onChange={(value) => {
            setIsDirty(true);
            rulesStore.setRule(value);
          }}
          onSave={save}
          onCreateEditor={setView}
        />
      </div>
    </PageLayout>
  );
});

export default EditRulePage;
