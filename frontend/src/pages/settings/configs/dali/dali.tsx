import { type TFunction } from 'i18next';
import { observer } from 'mobx-react-lite';
import { useEffect, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Link } from 'react-router-dom';
import { MIN_TABLET_WIDTH } from '@/common/breakpoints';
import { documentation } from '@/common/links';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { ScrollArea } from '@/components/scroll-area';
import { Tree, type TreeItem } from '@/components/tree';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import {
  daliGlobalStore,
  type ItemStore,
  type GroupStore,
  type DeviceStore,
  type BusStore,
  DaliPageStore,
} from '@/stores/dali';
import { useStore } from '@/utils/use-store';
import { BusTabContent } from './components/bus-tab-content';
import { DeviceTabContent } from './components/device-tab-content';
import { GatewayTabContent } from './components/gateway-tab-content';
import { GroupTabContent } from './components/group-tab-content';
import './styles.css';

const TabContent = ({ store }: { store: ItemStore }) => {
  if (store?.type === 'bus') {
    return <BusTabContent store={store as BusStore} />;
  }
  if (store?.type === 'group') {
    return <GroupTabContent store={store as GroupStore} />;
  }
  if (store?.type === 'device') {
    return <DeviceTabContent store={store as DeviceStore} />;
  }
  if (store?.type === 'gateway') {
    return <GatewayTabContent store={store} />;
  }
  return null;
};

const getItemTitle = (item: ItemStore, t: TFunction<'translation', undefined>): string => {
  if (item.type === 'group') {
    return t('dali.labels.group', { name: item.label });
  }
  if (item.type === 'bus') {
    return t('dali.labels.bus', { num: item.index });
  }
  return item.label;
};

const buildTreeItems = (
  items: ItemStore[],
  storeMap: Map<string, ItemStore>,
  t: TFunction<'translation', undefined>,
): TreeItem[] =>
  items.map((item) => {
    storeMap.set(item.id, item);
    let label: string | ReactNode = getItemTitle(item, t);
    if (item.type === 'device' && item.groups.length) {
      label = <>{item.label} <strong>{item.groups.map((g) => `G${g}`).join(' ')}</strong></>;
    }
    const children = 'children' in item ? item.children : [];
    return {
      id: item.id,
      label,
      children: children.length ? buildTreeItems(children, storeMap, t) : undefined,
    };
  });

const DaliPage = observer(() => {
  const store = useStore(() => new DaliPageStore(daliGlobalStore));
  const { t, i18n } = useTranslation();
  const showTreeWithContent = useMediaQuery({ minWidth: MIN_TABLET_WIDTH });
  const selectedItem = store.selectedItem;

  const itemStoreMap = new Map<string, ItemStore>();
  const data = buildTreeItems(store.gateways, itemStoreMap, t);

  useEffect(() => {
    const fetchData = async () => {
      await store.load();
      if (showTreeWithContent) {
        store.selectItem(store.gateways.at(0) ?? null);
      }
    };
    fetchData();
    return () => store.destroy();
  }, []);

  const onItemClick = (treeItem: TreeItem) => {
    store.selectItem(itemStoreMap.get(treeItem.id) ?? null);
  };

  return (
    <PageLayout
      title={t('dali.title')}
      infoLink={documentation[i18n.language]?.dali}
      hasRights={authStore.hasRights(UserRole.Admin)}
      isLoading={store.isLoading}
      errors={store.errors}
      actions={
        <>
          {!showTreeWithContent && selectedItem && (
            <Button label={t('dali.buttons.return')} variant="secondary" onClick={() => store.selectItem(null)} />
          )}
        </>
      }
      stickyHeader
    >
      {!store.isLoading && !store.errors?.length && !store.gateways.length ? (
        <Alert variant="warn">
          <Trans
            i18nKey="dali.labels.no-gateways"
            components={[<Link to="/settings/configs/serial-config" />]}
          />
        </Alert>
      ) : (
        <div className="dali">
          {(showTreeWithContent || !selectedItem) && (
            <ScrollArea className="dali-list">
              <aside>
                <Tree
                  data={data}
                  ariaLabel={t('dali.title')}
                  isDisabled={store.isLoading}
                  activeId={selectedItem?.id}
                  onItemClick={onItemClick}
                />
              </aside>
            </ScrollArea>
          )}
          {(showTreeWithContent || selectedItem) && (
            <section
              className="dali-content"
              aria-label={selectedItem ? getItemTitle(selectedItem, t) : undefined}
            >
              {!selectedItem?.isLoading && selectedItem?.error && (
                <Alert variant="danger">{selectedItem.error}</Alert>
              )}
              <TabContent key={selectedItem?.id} store={selectedItem} />
            </section>
          )}
        </div>
      )}
    </PageLayout>
  );
});

export default DaliPage;
