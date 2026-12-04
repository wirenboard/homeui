import type { ReactNode } from 'react';
import type {
  MatterAdvice, MatterBridgeAbout, MatterChannel, MatterFabric, MatterFabricController, MatterOutcome, MatterPairing,
  MatterPart, MatterParts, MatterSettings,
} from '@/stores/matter';

export interface StatusLineProps {
  // How the line came out: a problem carries the sign, one with nothing to say is grey.
  status: MatterOutcome;
  children: ReactNode;
}

export interface NamedLineProps {
  status: MatterOutcome;
  name: string;
  // The first line of a block goes without its name.
  isFirst?: boolean;
  // Said after the name and a dash, in place of a value.
  reason?: string;
  // The value, where there is no reason.
  children?: ReactNode;
}

export interface ProblemLinesProps {
  // What happened, said first and in bold.
  head: string;
  // What to do about it; a <link>part</link> of it leads to `to`.
  todo: string;
  // Absent for a problem whose remedy is not on a page: what to do is then said as it is.
  to?: string;
}

export interface DetailsProps {
  // What the row is called: the first line of the copy, where nothing else says whose details these are.
  title: string;
  children: ReactNode;
  // What stands at the foot: a way out of the details.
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
  rows: ReadonlyArray<readonly [ReactNode, ReactNode, MatterOutcome?]>;
}

export interface FabricDetailsProps {
  fabric: MatterFabric;
  // The rows of the list of devices: a part a fabric speaks of is called as its row calls it.
  parts?: MatterPart[];
  // The clock of the controller, in milliseconds: the times of the bridge are on it.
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
  // Said to a screen reader by the button that opens the menu.
  label: string;
  onChoose: (_action: FabricMenuAction) => void;
}

export interface FabricProps {
  fabric: MatterFabric;
}

export interface FabricLinesProps extends FabricProps {
  // The clock of the controller, in milliseconds.
  now: number;
  // Asked by the button of an advice; without it an advice is words only.
  onAdvice?: (_advice: MatterAdvice) => void;
}

export interface FabricAdviceProps {
  // The advice about one line of a fabric, as the bridge told it.
  advice: MatterAdvice[];
  onAct?: (_advice: MatterAdvice) => void;
}

/** The advice whose action is being asked about, and the fabric it is for. */
export interface AskedAdvice {
  fabric: MatterFabric;
  advice: MatterAdvice;
}

export interface FabricControllerProps {
  controller: MatterFabricController;
  // The rows of the list of devices: a part a fabric speaks of is called as its row calls it.
  parts?: MatterPart[];
  // When the fabric was paired, for the controller it was paired from.
  pairedAt?: number;
  now: number;
}

export interface FabricsCardProps {
  fabrics: MatterFabric[];
  // The rows of the list of devices: a part a fabric speaks of is called as its row calls it.
  parts?: MatterPart[];
  // When this controller started keeping pairing dates, for the fabrics that have no date
  // of their own. Null or undefined from a service that keeps none.
  fabricsSince?: number | null;
  onAction: (_fabric: MatterFabric, _action: FabricMenuAction) => void;
  onAdvice?: (_fabric: MatterFabric, _advice: MatterAdvice) => void;
  now?: number;
  // The fabric whose link is being checked, by index.
  checkingIndex?: number | null;
  // The fabric whose last check did not go through, by index.
  failedCheckIndex?: number | null;
  // Matter is off the network or the bridge does not answer: no link can be checked.
  isOffline?: boolean;
  onCheck?: (_fabric: MatterFabric) => void;
}

export interface PairingWindowProps {
  // The open window as the bridge reports it, or null while it is closed.
  pairing: MatterPairing | null;
  // No fabric is paired yet: the closed window is then an invitation and not a remark.
  isEmpty: boolean;
  // How many parts the bridge gives away, for the invitation to say what the first
  // fabric will get - and why it will get nothing: none is picked, none picked could be
  // read, or none picked is given.
  exposedCount: number;
  configuredCount: number;
  skippedCount?: number;
  // What is left of an open window, as the text to show.
  left: string;
  isChanging: boolean;
  // The request that is on its way asks for a window: said in words beside the button.
  isOpening?: boolean;
  hasFailed: boolean;
  // The last window ran out of time with nobody added: said, or the code just vanishes.
  hasExpired: boolean;
  // Matter has not started, so the button cannot help and says why instead.
  isOffline: boolean;
  // Asks the bridge to open the way in: the button "Add a fabric".
  onAdd: () => void;
  onClose: () => void;
}

export interface DevicesCardProps {
  parts: MatterParts;
  // Opens the card of the device of a part in the configurator.
  onOpenInConfigurator: (_part: MatterPart) => void;
  // For the names of the apps that follow a part, or do not.
  fabrics?: MatterFabric[];
  // The config could not be read: an empty list is then not "nothing is configured".
  isUnread?: boolean;
  // The devices whose switch "give to Matter" is on its way to the bridge, by did.
  exportingDids?: ReadonlySet<string>;
  // The device whose last switch did not go through, by did.
  failedExportDid?: string | null;
  // Throws the switch of a device; without it a device has no switch.
  onExport?: (_did: string, _enabled: boolean) => void;
}

export interface PartProps {
  part: MatterPart;
}

export interface DeviceNameProps extends PartProps {
  onOpenInConfigurator: () => void;
  // One line, the zone beside the name: the way it stands over a part on a phone.
  isLine?: boolean;
  // The switch "give to Matter" of the device is on its way, or did not go through.
  isExporting?: boolean;
  hasExportFailed?: boolean;
  // Throws that switch; without it there is none.
  onExport?: (_enabled: boolean) => void;
}

export interface ChannelProps {
  channel: MatterChannel;
}

export interface PartAppsProps extends PartProps {
  fabrics: MatterFabric[];
}

export interface PartDetailsProps extends PartAppsProps {
  onOpenInConfigurator: () => void;
}

export interface FabricLabelDialogProps {
  // The fabric being labelled, or null while the dialog is closed. A snapshot taken when
  // the menu was used, so a poll of the store cannot change it mid-edit.
  fabric: MatterFabric | null;
  onClose: () => void;
}

export interface CopyFieldProps {
  label: string;
  // Shown as it is printed by the smart home apps, the manual code grouped with dashes.
  text: string;
  // Put in the clipboard: the apps expect the manual code without the grouping dashes.
  value: string;
}

export interface AboutCardProps {
  // As the bridge says it of itself. Undefined from a bridge older than this page, null
  // while it has no node to read: the lines then say "unknown".
  about?: MatterBridgeAbout | null;
  version: string;
  // A request to the bridge is on its way: the reset is not offered beside it.
  isBusy: boolean;
  onReset: () => void;
}

export interface SettingsCardProps {
  // As the bridge holds them: the switch shows this and not what was clicked. Undefined
  // from a bridge older than this page, and then the card has no switch.
  settings?: MatterSettings;
  isSaving: boolean;
  hasFailed: boolean;
  onChange: (_settings: Partial<MatterSettings>) => void;
  // The settings the bridge shows and does not let anybody change yet, by name.
  fixed?: string[];
  // The line about the pairing code is drawn only when there is a way to change it.
  onNewCode?: () => void;
  // False while a fabric is being added: the bridge will not change the code then.
  canChangeCode?: boolean;
  // Matter is not running or the bridge does not answer: it refuses the change, so there is no button.
  isOffline?: boolean;
  isCodeBusy?: boolean;
}
