import { json } from '@codemirror/lang-json';
import {
  Alert,
  Button,
  Drawer,
  Dropdown,
  type Option,
  BooleanField,
  Icon,
  Input,
  Switch,
  Textarea,
} from '@wirenboard/ui-kit';
import { MAX_MOBILE_WIDTH } from '@wirenboard/ui-kit';
import { FileCodeIcon, FileListIcon as FilelistIcon, MoveIcon, TrashIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { ReactSortable } from 'react-sortablejs';
import { CodeEditor } from '@/components/code-editor';
import { WHOLE_DEVICE_CELL_TYPE } from '@/stores/dashboards/widget-cells';
import { generateNextId } from '@/utils/id';
import type { CellSimple, WidgetEditProps } from './types';
import './styles.css';

export const WidgetEdit = ({ widget, cells, devices, topics, isOpened, onSave, onClose }: WidgetEditProps) => {
  const { t } = useTranslation();
  const showCellsStacked = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [widgetCells, setWidgetCells] = useState<(CellSimple)[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isJsonView, setIsJsonView] = useState(false);
  const [name, setName] = useState(widget?.name);
  const [isCompactView, setIsCompactView] = useState(Boolean(widget?.compact));
  const [description, setDescription] = useState(widget?.description);
  const [code, setCode] = useState('');
  const hasInvertedColumn = useMemo(() => widgetCells.some((cell) => cell?.type === 'switch'), [widgetCells]);
  const isCodeValid = useMemo(() => {
    try {
      JSON.parse(code);
      return true;
    } catch (err) {
      return false;
    }
  }, [code]);

  useEffect(() => {
    setWidgetCells(widget.cells.map((cell) => {
      let data = cell;
      if (cells.get(cell.id)) {
        data = { ...data, name: cell.name || cells.get(cell.id).name, type: cell.type || cells.get(cell.id).type };
      }
      return { ...data };
    }));
    setName(widget.name);
    setIsCompactView(widget.compact);
    setIsDirty(false);
  }, [widget.id]);

  useEffect(() => {
    if (!isJsonView) {
      setCode(JSON.stringify({
        name,
        description,
        compact: isCompactView,
        cells: widgetCells,
      }, null, 2));
    }
  }, [widget, name, description, isCompactView, isJsonView, widgetCells]);

  const removeCell = (id: string) => {
    setWidgetCells(widgetCells.filter((cell) => cell.id !== id));
    setIsDirty(true);
  };

  const updateCell = (cellId: string, value: any) => {
    const updatedValue = widgetCells.map((widgetCell) =>
      cellId === widgetCell.id
        ? { ...widgetCell, ...value }
        : widgetCell,
    );
    setWidgetCells(updatedValue);
    setIsDirty(true);
  };

  useEffect(() => {
    if (!isJsonView) {
      return;
    }
    try {
      const data = JSON.parse(code);
      setName(data.name || '');
      setWidgetCells(data.cells || []);
      setDescription(data.description || '');
      setIsCompactView(data.compact || false);
    } catch (err) {
    }
  }, [code, isJsonView]);

  const controlsOptions = useMemo(() => {
    const uniqueSeparatorId = generateNextId(widgetCells.map((item, i) => item.id || String(i)), 'separator');
    const addedIds = new Set(
      widgetCells
        .filter((c) => !c.id?.startsWith('separator'))
        .map((c) => c.id),
    );
    const groups = (topics || [])
      .map((group) => ({
        label: group.label,
        options: group.options
          .filter((opt) => !addedIds.has(opt.value))
          .map((opt) => devices?.has(opt.value)
            ? { ...opt, tag: t('widget.buttons.add-whole-device') }
            : opt),
      }))
      .filter((group) => group.options.length > 0);
    return [
      { label: t('widget.labels.separator'), value: uniqueSeparatorId },
      ...groups,
    ];
  }, [widgetCells, topics, devices, t]);

  const createWidgetCell = (id: string): CellSimple => {
    if (devices?.has(id)) {
      return { id, name: devices.get(id).name, type: WHOLE_DEVICE_CELL_TYPE, extra: {} };
    }
    if (id.startsWith('separator')) {
      return { id, name: t('widget.labels.separator'), type: 'separator', extra: {} };
    }
    return { id, name: cells.get(id).name, type: cells.get(id).type, extra: {} };
  };

  const isSaveDisabled = !isCodeValid || !name || !widgetCells.length;

  const handleSave = () => {
    onSave({
      name,
      description,
      id: widget.id,
      cells: widgetCells,
      compact: isCompactView,
    });
  };

  return (
    <Drawer
      className="widgetEdit"
      isOpened={isOpened}
      heading={widget.id ? `${t('widget.labels.edit')} ${widget.name}` : t('widget.labels.create')}
      width={{ 0: 700, 1200: 800, 1600: 1000 }}
      showCloseButton={false}
      headerActions={isJsonView
        ? (
          <Button
            variant="secondary"
            icon={FilelistIcon}
            aria-label={t('widget.buttons.editor')}
            size="large"
            isOutlined
            onClick={() => setIsJsonView(!isJsonView)}
          />
        )
        : (
          <Button
            variant="secondary"
            icon={FileCodeIcon}
            aria-label={t('widget.buttons.edit-json')}
            size="large"
            isOutlined
            onClick={() => setIsJsonView(!isJsonView)}
          />
        )
      }
      footerActions={(
        <>
          <Button
            className="confirm-action"
            label={t('modal.labels.cancel')}
            variant="secondary"
            onClick={onClose}
          />
          <Button
            className="confirm-action"
            label={t('widget.buttons.save')}
            disabled={isSaveDisabled}
            onClick={handleSave}
          />
        </>
      )}
      isDirty={isDirty}
      onClose={onClose}
    >
      <div className="widgetEdit-content">
        {isJsonView ? (
          <CodeEditor
            text={code}
            extensions={[json()]}
            autoFocus
            onChange={(val) => {
              setCode(val);
              setIsDirty(true);
            }}
          />
        ) : (
          <>
            {widget.associatedDashboards?.length > 1 && (
              <Alert className="widgetEdit-warn" variant="warn" withIcon={false}>
                <p>{t('widget.labels.warning')}</p>
                <ul className="widgetEdit-list">
                  {widget.associatedDashboards.map((dashboard) => (<li key={dashboard.id}>{dashboard.name}</li>))}
                </ul>
              </Alert>
            )}

            <div className="widgetEdit-fields">
              <Input
                className={classNames('widgetEdit-input', 'widgetEdit-name')}
                placeholder={t('widget.labels.name')}
                ariaLabel={t('widget.labels.name')}
                value={name}
                isDisabled={isJsonView}
                autoFocus
                onChange={(value: string) => {
                  setName(value);
                  setIsDirty(true);
                }}
              />

              <Textarea
                className="widgetEdit-description"
                placeholder={t('widget.labels.description')}
                ariaLabel={t('widget.labels.description')}
                value={description}
                onChange={(value) => {
                  setDescription(value);
                  setIsDirty(true);
                }}
              />

              <label className="widgetEdit-label">
                <div>{t('widget.labels.compact')}</div>
                <Switch
                  id="compact"
                  value={isCompactView}
                  onChange={(value) => {
                    setIsCompactView(value);
                    setIsDirty(true);
                  }}
                />
              </label>
            </div>

            <div className="widgetEdit-controls">
              {!!widgetCells.length && (
                <div
                  className={classNames('widgetEdit-editedHeading', 'widgetEdit-editedCell', {
                    'widgetEdit-editedCellWithInverted': hasInvertedColumn,
                  })}
                >
                  <div></div>
                  <div className="widgetEdit-id">id</div>
                  <div>{t('widget.labels.name')}</div>
                  <div>{t('widget.labels.type')}</div>
                  {hasInvertedColumn && <div className="widgetEdit-invert">{t('widget.labels.invert')}</div>}
                  <div className="widgetEdit-readonly">{t('widget.labels.readOnly')}</div>
                </div>
              )}

              <ReactSortable
                list={widgetCells}
                setList={(val) => {
                  if (val.length) {
                    setWidgetCells(val.map((cell: any) => {
                      // eslint-disable-next-line no-unused-vars
                      const { chosen, ...value } = cell;
                      return value;
                    }));
                    setIsDirty(true);
                  }
                }}
                handle=".widgetEdit-sortHandle"
                animation={150}
                className="widgetEdit-cellsContainer"
              >
                {widgetCells.map((cell, i) => (
                  <div
                    key={cell.id || i}
                    className={classNames('widgetEdit-editedCell', {
                      'widgetEdit-editedCellWithInverted': hasInvertedColumn,
                    })}
                    tabIndex={0}
                  >
                    {!showCellsStacked && (
                      <div className="widgetEdit-sort">
                        {widgetCells.length > 1 && (
                          <Icon icon={MoveIcon} className="widgetEdit-sortHandle widgetEdit-iconAction" />
                        )}
                      </div>
                    )}
                    <div className="widgetEdit-id">{cell.id}</div>
                    {cell.type === WHOLE_DEVICE_CELL_TYPE ? (
                      <div className="widgetEdit-controlName">
                        {t('widget.labels.whole-device')}: {devices?.get(cell.id)?.name || cell.name}
                      </div>
                    ) : (
                      <Input
                        className="widgetEdit-controlName"
                        value={cell.name}
                        onChange={(name: string) => updateCell(cell.id, { name })}
                      />
                    )}
                    <div className="widgetEdit-type">
                      {cells.has(cell.id) || cell.type === WHOLE_DEVICE_CELL_TYPE
                        ? cell.type
                        : cell.id?.startsWith('separator') ? 'separator' : 'incomplete'}
                    </div>
                    {hasInvertedColumn && (
                      <div className="widgetEdit-invert">
                        {cell.type === 'switch' && (
                          <BooleanField
                            value={cell.extra?.invert}
                            title={showCellsStacked && t('widget.labels.invert')}
                            onChange={(invert) => updateCell(cell.id, { extra: { invert } })}
                          />
                        )}
                      </div>
                    )}
                    <div className="widgetEdit-readonly">
                      <BooleanField
                        value={cell.readOnly}
                        title={showCellsStacked && t('widget.labels.readOnly')}
                        onChange={(readOnly) => updateCell(cell.id, { readOnly })}
                      />
                    </div>
                    <Button
                      className="widgetEdit-remove"
                      variant="secondary"
                      icon={TrashIcon}
                      aria-label={t('widget.buttons.delete-control')}
                      size="large"
                      isOutlined
                      onClick={() => removeCell(cell.id)}
                    />
                  </div>
                ))}
              </ReactSortable>
            </div>

            <Dropdown
              value={null}
              className="widgetEdit-dropdown"
              placeholder={t('widget.labels.add-control')}
              ariaLabel={t('widget.labels.add-control')}
              options={controlsOptions}
              menuMaxWidth={320}
              isButton
              isSearchable
              onChange={(option: Option<string>) => {
                if (option) {
                  setIsDirty(true);
                  setWidgetCells([...widgetCells, createWidgetCell(option.value)]);
                }
              }}
            />
          </>
        )}
      </div>
    </Drawer>
  );
};
