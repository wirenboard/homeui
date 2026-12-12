import { matterBridgeStore } from '@/stores/matter-bridge';

// Escape and a click outside close a dialog too: a failure forgotten before the answer would show in the next one.
export const closeUnlessBusy = (isBusy: boolean, onClose: () => void) => () => {
  if (isBusy) {
    return;
  }
  onClose();
  matterBridgeStore.forgetDialogFailures();
};
