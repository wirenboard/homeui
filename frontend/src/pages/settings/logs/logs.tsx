import classNames from 'classnames';
import { format } from 'date-fns';
import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import InfiniteScroll from 'react-infinite-scroll-component';
import { useSearchParams } from 'react-router-dom';
import DownloadIcon from '@/assets/icons/download.svg';
import FilterIcon from '@/assets/icons/filter.svg';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { RpcErrorCode } from '@/common/constants';
import { documentation } from '@/common/links';
import { Button } from '@/components/button';
import { Loader } from '@/components/loader';
import { Popup } from '@/components/popup';
import { Tooltip } from '@/components/tooltip';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { LogLevel, LogsStore, type Log } from '@/stores/logs';
import { downloadFile } from '@/utils/download';
import { useStore } from '@/utils/use-store';
import { LogsFilters } from './componentns/filters';
import './styles.css';

const parseFilterFromParams = (params: URLSearchParams) => {
  const levelsParam = params.get('levels');
  const timeParam = params.get('time');
  return {
    levels: levelsParam ? levelsParam.split(',').map(Number) : null,
    boot: params.get('boot') || null,
    service: params.get('service') || null,
    time: timeParam ? Number(timeParam) : null,
    regex: params.get('regex') === '1',
    pattern: params.get('pattern') || '',
    'case-sensitive': params.get('case') !== '0',
  };
};

const syncFilterToParams = (filter: any, setSearchParams: (params: URLSearchParams, opts?: any) => void) => {
  const params = new URLSearchParams();
  if (filter.service) params.set('service', filter.service);
  if (filter.boot) params.set('boot', filter.boot);
  if (filter.levels?.length) params.set('levels', filter.levels.join(','));
  if (filter.time) params.set('time', String(filter.time));
  if (filter.pattern) params.set('pattern', filter.pattern);
  if (filter.regex) params.set('regex', '1');
  if (!filter['case-sensitive']) params.set('case', '0');
  setSearchParams(params, { replace: true });
};

const MOBILE_MEDIA_QUERY = `(max-width: ${MAX_MOBILE_WIDTH}px)`;

const LogsPage = observer(() => {
  const { t, i18n } = useTranslation();
  const store = useStore(() => new LogsStore());
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<any>(() => parseFilterFromParams(searchParams));
  const [hasMore, setHasMore] = useState(true);
  const [errors, setErrors] = useState([]);
  const [liveUpdate, setLiveUpdate] = useState(false);
  const fetchLogsRef = useRef<(direction?: 'forward' | 'backward') => void>(null);
  const [showLoading, setShowLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_MEDIA_QUERY).matches);
  const [isFiltersPopupOpen, setIsFiltersPopupOpen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    const update = () => setIsMobile(mediaQuery.matches);
    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!store.isLoading) {
      setShowLoading(false);
      return;
    }
    const timeout = setTimeout(() => setShowLoading(true), 1000);
    return () => clearTimeout(timeout);
  }, [store.isLoading]);

  useEffect(() => {
    syncFilterToParams(filter, setSearchParams);
  }, [filter]);

  useEffect(() => {
    store.loadServicesAndBoots().catch(() => {
      setErrors([{ variant: 'danger', text: t('logs.errors.services') }]);
    });
  }, []);

  useEffect(() => {
    let stale = false;
    store.loadLogs(filter, true).then((isThereMoreLogs) => {
      if (stale) return;
      setErrors([]);
      setHasMore(isThereMoreLogs);
      if (filter.time) {
        const container = document.getElementById('logs-container');

        requestAnimationFrame(() => {
          container.scrollTop = -(container.clientHeight / 2);
        });
      }
    }).catch((err) => {
      if ([RpcErrorCode.Parse, RpcErrorCode.Server, RpcErrorCode.Timeout].includes(err.code)) {
        store.clearLogs();
        return;
      }
      if (stale) return;
      setErrors([{ variant: 'danger', text: t('logs.errors.unavailable') }]);
    });
    return () => {
      stale = true;
    };
  }, [filter]);

  const fetchLogs = useCallback((direction: 'forward' | 'backward' = 'backward') => {
    const container = document.getElementById('logs-container');
    const oldScrollTop = direction === 'forward'
      ? document.querySelector('.infinite-scroll-component').clientHeight
      : container.scrollTop;

    const logsCountBefore = store.logs.length;
    store.loadLogs({ ...filter, cursor: { direction } })
      .then((isThereMoreLogs) => {
        setErrors([]);
        if (direction === 'backward') {
          setHasMore(isThereMoreLogs);
        }
        const hasNewLogs = store.logs.length > logsCountBefore && store.logs.at(-1)?.msg !== undefined;
        requestAnimationFrame(() => {
          if (liveUpdate && direction === 'forward') {
            if (hasNewLogs) {
              // -1 instead of 0 so smooth scroll always has distance to animate
              container.scrollTo({ top: -1, behavior: 'smooth' });
            }
          } else {
            container.scrollTop = direction === 'forward'
              ? oldScrollTop - document.querySelector('.infinite-scroll-component').clientHeight
              : oldScrollTop;
          }
        });
      }).catch((err) => {
        if ([RpcErrorCode.Parse, RpcErrorCode.Server, RpcErrorCode.Timeout].includes(err.code)) {
          store.clearLogs();
          return;
        }
        setErrors([{ variant: 'danger', text: t('logs.errors.unavailable') }]);
      });
  }, [filter, liveUpdate]);

  fetchLogsRef.current = fetchLogs;

  useEffect(() => {
    if (!liveUpdate) return;
    const intervalId = setInterval(() => {
      if (!store.isLoading && store.logs.length) {
        fetchLogsRef.current?.('forward');
      }
    }, 5000);
    return () => clearInterval(intervalId);
  }, [liveUpdate]);

  const downloadLogs = () => {
    const getDate = (time: number) => new Date(time).toISOString();

    const formatLogRow = (log: Log, service: string) => (
      `${getDate(log.time)} [${service?.split('.')[0] || log.service}] ${log.msg}`
    );

    const makeLogHeader = () => {
      const service = filter.service || 'All services';
      let header = `(${service}) (${getDate(store.logs[0].time)} - ${getDate(store.logs.at(-1).time)})`;
      if (filter.pattern) {
        if (filter.regex) {
          header += `, regular expression "${filter.pattern}"`;
        } else {
          header += `, pattern "${filter.pattern}"`;
        }
        if (filter['case-sensitive']) {
          header += ', match case';
        }
      }
      return header + '\n\n';
    };

    const file = new Blob(
      [makeLogHeader(), store.logs.filter((log) => log?.msg).map((l) => formatLogRow(l, filter.service)).join('\n')],
      { type: 'text/txt' },
    );
    const fileName = `${format(store.logs[0].time, 'yyyyMMdd')}T${format(store.logs[0].time, 'HHmmss')}`;
    downloadFile(`${filter.service?.split('.')[0] || 'log'}_${fileName}.log`, file);
  };

  const filtersElement = (
    <LogsFilters
      store={store}
      filter={filter}
      liveUpdate={liveUpdate}
      onLiveUpdateChange={setLiveUpdate}
      onFilterChange={(value) => {
        setHasMore(true);
        setFilter(value);
      }}
    />
  );

  return (
    <PageLayout
      title={t('logs.title')}
      infoLink={documentation[i18n.language]?.logs}
      hasRights={authStore.hasRights(UserRole.Operator)}
      errors={errors}
      actions={
        <>
          {!errors.length && isMobile && (
            <Popup
              isOpen={isFiltersPopupOpen}
              placement="bottom-end"
              content={<div className="logsFilters-mobilePopup">{filtersElement}</div>}
              onOpenChange={setIsFiltersPopupOpen}
            >
              <Tooltip text={t('logs.buttons.filters')} placement="bottom">
                <Button
                  variant="secondary"
                  icon={<FilterIcon />}
                  aria-label={t('logs.buttons.filters')}
                />
              </Tooltip>
            </Popup>
          )}
          <Tooltip text={t('logs.buttons.save')} placement="bottom">
            <Button
              variant="secondary"
              icon={<DownloadIcon />}
              disabled={!store.logs.length}
              onClick={downloadLogs}
            />
          </Tooltip>
        </>
      }
      stickyHeader
    >
      {!errors.length && !isMobile && filtersElement}
      {showLoading && (
        <div className="logs-searchProgress">
          <Loader
            size="small"
            caption={store.searchedUntil
              ? t('logs.labels.searching', { time: format(store.searchedUntil, 'dd-MM-yyyy HH:mm:ss') })
              : t('common.labels.loading')}
          />
        </div>
      )}
      <div
        className="logs-container"
        id="logs-container"
        onWheel={() => {
          if (liveUpdate) {
            setLiveUpdate(false);
          }
        }}
        onTouchMove={() => {
          if (liveUpdate) {
            setLiveUpdate(false);
          }
        }}
      >
        <InfiniteScroll
          dataLength={store.logs.length}
          next={() => {
            // It is called on mount too, while the initial load is still running
            if (!store.isLoading) {
              fetchLogs();
            }
          }}
          loader=""
          style={{ display: 'flex', flexDirection: 'column-reverse' }}
          scrollableTarget="logs-container"
          endMessage={store.logs.length ? '' : t('logs.labels.no-logs-with-filter')}
          hasMore={hasMore}
          initialScrollY={332}
          inverse
          onScroll={(ev: MouseEvent) => {
            if (!liveUpdate && !store.isLoading && (ev.target as HTMLDivElement).scrollTop >= 0) {
              fetchLogs('forward');
            }
          }}
        >
          <div className="logs-grid">
            {store.logs.map((log, i) => {
              const cellClass = classNames('logs-cell', {
                'logs-cellWarn': log.level === LogLevel.Warning,
                'logs-cellError': log.level === LogLevel.Error,
              });
              return (
                <div className="logs-item" key={log.time.toString() + i}>
                  <div className={classNames('logs-itemDate', cellClass)}>
                    {format(log.time, 'dd-MM-yyyy HH:mm:ss.SSS')}
                  </div>
                  <div className={classNames('logs-itemService', cellClass)}>
                    {log.service ? `[${log.service}]` : ''}
                  </div>
                  <div
                    className={classNames('logs-itemText', cellClass, {
                      'logs-cellDebug': log.level === LogLevel.Debug,
                    })}
                  >
                    {log.msg}
                  </div>
                </div>
              );
            })}
          </div>
        </InfiniteScroll>
      </div>
    </PageLayout>
  );
});

export default LogsPage;
