import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useMediaQuery } from 'react-responsive';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { serialConfiPath } from '@/common/paths';
import i18n from '@/i18n/config';
import {
  configEditorProxy,
  deviceManagerProxy,
  fwUpdateProxy,
  mqttClient,
  serialDeviceProxy,
  serialPortProxy,
  serialProxy,
  serialTemplatesProxy,
} from '@/services';
import { usePreventLeavePage } from '@/utils/prevent-page-leave';
import { useStore } from '@/utils/use-store';
import ConfigEditorPage from './config-editor';
import { DeviceManagerPageStore } from './device-manager-page-store';
import ScanPage from './scan';
import type { StateTransitions } from './types';

const DeviceManagerPage = observer(() => {
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });

  const store = useStore(() => {
    let storeInstance: DeviceManagerPageStore;

    const loadConfig = async () => {
      const response = await serialProxy.Load({ lang: i18n.language });
      return {
        config: response.config,
        schema: response.schema,
        deviceTypeGroups: response.types,
      };
    };

    const saveConfig = async (content: any) => {
      // wb-mqtt-serial before 2.282.0 has no config/Save, its config is saved by wb-mqtt-confed
      if (await serialProxy.hasMethod('Save')) {
        await serialProxy.Save({ config: content });
      } else {
        await configEditorProxy.Save({ path: serialConfiPath, content });
      }
    };

    const loadDeviceTypeSchema = async (deviceType: string) => {
      try {
        return await serialProxy.GetSchema({ type: deviceType });
      } catch (err: any) {
        throw new Error(err.message + (err.data ? ': ' + err.data : ''));
      }
    };

    const stateTransitions: StateTransitions = {
      toMobileContent: () => {},
      toScan: () => {},
      toTabs: () => {},
      onLeaveScan: (selectedDevices) => {
        if (selectedDevices) {
          storeInstance.addScannedDevices(selectedDevices);
        }
      },
      onLeaveSearchDisconnectedDevice: (selectedDevice) => {
        storeInstance.restoreDisconnectedDevice(selectedDevice);
      },
    };

    storeInstance = new DeviceManagerPageStore(
      loadConfig,
      saveConfig,
      stateTransitions,
      loadDeviceTypeSchema,
      deviceManagerProxy,
      fwUpdateProxy,
      serialDeviceProxy,
      serialPortProxy,
    );

    return storeInstance;
  });
  const isScanning = store.shouldConfirmLeavePage();
  const confirmMessage = isScanning
    ? i18n.t('device-manager.prompt.prevent-leave')
    : i18n.t('common.prompt.dirty');
  const { setIsDirty } = usePreventLeavePage(confirmMessage);

  useEffect(() => {
    store.setMobileMode(isMobile);
  });

  useEffect(() => {
    setIsDirty(store.isDirty || isScanning);
  }, [store.isDirty, isScanning]);

  useEffect(() => {
    mqttClient.whenReady()
      .then(() => {
        return store.loadConfig();
      })
      .then(() => {
        mqttClient.addStickySubscription('/devices/+/meta/error', (msg: any) => {
          store.setDeviceDisconnected(msg.topic, msg.payload);
        });
        mqttClient.addStickySubscription('/wb-mqtt-serial/bus_scan/state', (msg: any) =>
          store.updateScanState(msg.payload),
        );
        mqttClient.addStickySubscription('/wb-mqtt-serial/firmware_update/state', (msg: any) =>
          store.setEmbeddedSoftwareUpdateProgress(msg.payload),
        );
      });
  }, []);

  if (store.newDevicesScanPageStore.active || store.searchDisconnectedScanPageStore.active) {
    const scanType = store.newDevicesScanPageStore.active ? 'new' : 'disconnected';
    return (
      <ScanPage
        scanType={scanType}
        pageStore={scanType === 'new' ? store.newDevicesScanPageStore : store.searchDisconnectedScanPageStore}
        onAddDeviceManually={scanType === 'new' ? () => store.cancelScanToAddDeviceManually() : undefined}
      />
    );
  }

  return (
    <ConfigEditorPage
      pageStore={store.configEditorPageStore}
      serialTemplatesProxy={serialTemplatesProxy}
      onAddWbDevice={() => store.addWbDevice()}
      onSearchDisconnectedDevice={() => store.searchDisconnectedDevice()}
    />
  );
});

export default DeviceManagerPage;
