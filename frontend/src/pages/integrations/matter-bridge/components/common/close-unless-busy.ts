import { matterBridgeStore } from '@/stores/matter-bridge';

export const closeUnlessBusy = (isBusy: boolean, onClose: () => void) => () => {
  if (isBusy) {
    return;
  }
  onClose();
  matterBridgeStore.forgetDialogFailures();
};
