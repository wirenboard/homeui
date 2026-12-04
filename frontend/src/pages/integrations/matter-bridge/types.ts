import type { ReactNode } from 'react';
import type {
  MatterBridgeAdvice, MatterBridgeAbout, MatterBridgeChannel, MatterFabric, MatterFabricController, MatterBridgeOutcome,
  MatterPairing, MatterBridgePart, MatterBridgeParts, MatterBridgeSettings,
} from '@/stores/matter-bridge';

export interface StatusLineProps {
  status: MatterBridgeOutcome;
  children: ReactNode;
}

export interface NamedLineProps {
  status: MatterBridgeOutcome;
  name: string;
  // The first line of a block goes without its name.
  isFirst?: boolean;
  // Said after the name and a dash, in place of a value.
  reason?: string;
  children?: ReactNode;
}

export interface ProblemLinesProps {
  head: string;
  // A <link>part</link> of it leads to `to`.
  todo: string;
  // Absent for a problem whose remedy is not on a page.
  to?: string;
}

export interface DetailsProps {
  // The first line of the copy, where nothing else says whose details these are.
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export interface DetailsToggleProps {
  isOpened: boolean;
  label: string;
  onToggle: () => void;
}

export interface DetailsSectionProps {
  title: string;
  children: ReactNode;
}

export interface DetailsFactsProps {
  // A name, what stands beside it, and - where the row is a check - how it came out.
  rows: ReadonlyArray<readonly [ReactNode, ReactNode, MatterBridgeOutcome?]>;
}

export interface FabricDetailsProps {
  fabric: MatterFabric;
  // The rows of the list of devices: a part a fabric speaks of is called as its row calls it.
  parts?: MatterBridgePart[];
  // On the clock of the controller.
  now: number;
  isChecking: boolean;
  hasCheckFailed: boolean;
  // Off the network the bridge has no session to ask the app over: there is no button.
  isOffline?: boolean;
  onCheck: () => void;
}

export enum FabricMenuAction {
  SetLocalFabricLabel = 'set-local-fabric-label',
  Unpair = 'unpair',
}

export interface FabricMenuProps {
  label: string;
  onChoose: (_action: FabricMenuAction) => void;
}

export interface FabricProps {
  fabric: MatterFabric;
}

export interface FabricLinesProps extends FabricProps {
  now: number;
  // Without it an advice is words only.
  onAdvice?: (_advice: MatterBridgeAdvice) => void;
}

export interface FabricAdviceProps {
  advice: MatterBridgeAdvice[];
  onAct?: (_advice: MatterBridgeAdvice) => void;
}

export interface AskedAdvice {
  fabric: MatterFabric;
  advice: MatterBridgeAdvice;
}

export interface FabricControllerProps {
  controller: MatterFabricController;
  parts?: MatterBridgePart[];
  // When the fabric was paired, for the controller it was paired from.
  pairedAt?: number;
  now: number;
}

export interface FabricsCardProps {
  fabrics: MatterFabric[];
  // The way to add a fabric: it goes under the list.
  children: ReactNode;
  parts?: MatterBridgePart[];
  // When this controller started keeping pairing dates, for the fabrics that have no date of their own.
  fabricsSince?: number | null;
  onAction: (_fabric: MatterFabric, _action: FabricMenuAction) => void;
  onAdvice?: (_fabric: MatterFabric, _advice: MatterBridgeAdvice) => void;
  now?: number;
  checkingIndex?: number | null;
  failedCheckIndex?: number | null;
  // Matter is off the network or the bridge does not answer: no link can be checked.
  isOffline?: boolean;
  onCheck: (_fabric: MatterFabric) => void;
}

export interface PairingWindowProps {
  pairing: MatterPairing | null;
  // No fabric is paired yet: the closed window is then an invitation and not a remark.
  isEmpty: boolean;
  // For the invitation to say what the first fabric will get, and why it will get nothing.
  exposedCount: number;
  configuredCount: number;
  skippedCount?: number;
  // What is left of an open window, as the text to show.
  left: string;
  isChanging: boolean;
  isOpening?: boolean;
  hasFailed: boolean;
  hasExpired: boolean;
  // Matter has not started, so the button cannot help and says why instead.
  isOffline: boolean;
  onAdd: () => void;
  onClose: () => void;
}

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  onOpenInConfigurator: (_part: MatterBridgePart) => void;
  fabrics?: MatterFabric[];
  // The config could not be read: an empty list is then not "nothing is configured".
  isUnread?: boolean;
  // By did.
  exportingDids: ReadonlySet<string>;
  failedExportDid?: string | null;
  onExport: (_did: string, _enabled: boolean) => void;
}

export interface PartProps {
  part: MatterBridgePart;
}

export interface DeviceNameProps extends PartProps {
  onOpenInConfigurator: () => void;
  // One line, the zone beside the name: the way it stands over a part on a phone.
  isLine?: boolean;
  isExporting?: boolean;
  hasExportFailed?: boolean;
  onExport: (_enabled: boolean) => void;
}

export interface ChannelProps {
  channel: MatterBridgeChannel;
}

export interface PartAppsProps extends PartProps {
  fabrics: MatterFabric[];
}

export interface PartDetailsProps extends PartAppsProps {
  onOpenInConfigurator: () => void;
}

export interface FabricLabelDialogProps {
  // A snapshot taken when the menu was used, so a poll of the store cannot change it mid-edit.
  fabric: MatterFabric | null;
  onClose: () => void;
}

export interface CopyFieldProps {
  label: string;
  text: string;
  // Put in the clipboard: the apps expect the manual code without the grouping dashes.
  value: string;
}

export interface AboutCardProps {
  // Null while the bridge has no node to read: the lines then say "unknown".
  about?: MatterBridgeAbout | null;
  version: string;
  // A request to the bridge is on its way: the reset is not offered beside it.
  isBusy: boolean;
  onReset: () => void;
}

export interface SettingsCardProps {
  // As the bridge holds them: the switch shows this and not what was clicked.
  settings: MatterBridgeSettings;
  isSaving: boolean;
  hasFailed: boolean;
  onChange: (_settings: Partial<MatterBridgeSettings>) => void;
  // The settings the bridge shows and does not let anybody change yet, by name.
  fixed: string[];
  onNewCode: () => void;
  // False while a fabric is being added: the bridge will not change the code then.
  canChangeCode?: boolean;
  // Matter is not running or the bridge does not answer: it refuses the change, so there is no button.
  isOffline?: boolean;
  isCodeBusy?: boolean;
}
