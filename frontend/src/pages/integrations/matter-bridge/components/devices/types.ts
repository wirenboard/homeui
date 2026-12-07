import type {
  MatterBridgeChannel, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
} from '@/stores/matter-bridge';

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  onOpenInConfigurator: (_part: MatterBridgePart) => void;
  fabrics?: MatterBridgeFabric[];
  /** The config could not be read: an empty list is then not "nothing is configured". */
  isUnread?: boolean;
  exportingDids: ReadonlySet<string>;
  failedExportDid?: string | null;
  onExport: (_did: string, _enabled: boolean) => void;
}

export interface PartProps {
  part: MatterBridgePart;
}

export interface DeviceNameProps extends PartProps {
  onOpenInConfigurator: () => void;
  /** One line, the zone beside the name: the way it stands over a part on a phone. */
  isLine?: boolean;
  isExporting?: boolean;
  hasExportFailed?: boolean;
  onExport: (_enabled: boolean) => void;
}

export interface ChannelProps {
  channel: MatterBridgeChannel;
}

export interface PartAppsProps extends PartProps {
  fabrics: MatterBridgeFabric[];
}

export interface PartDetailsProps extends PartAppsProps {
  onOpenInConfigurator: () => void;
}
