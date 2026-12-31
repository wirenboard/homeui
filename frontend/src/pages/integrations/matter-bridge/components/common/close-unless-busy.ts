export const closeUnlessBusy = (isBusy: boolean, onClose: () => void) => () => {
  if (!isBusy) {
    onClose();
  }
};
