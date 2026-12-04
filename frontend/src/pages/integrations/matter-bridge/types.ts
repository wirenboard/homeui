export interface PageProblemsOptions {
  /** The menu has answered: before that, a missing module is not yet known to be missing. */
  isMenuLoaded: boolean;
  isInstalled: boolean;
}

export interface BridgeDialogProps {
  isOpened: boolean;
  onClose: () => void;
}
