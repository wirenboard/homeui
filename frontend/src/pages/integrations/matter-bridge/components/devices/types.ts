import type {
  MatterBridgeChannel, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
} from '@/stores/matter-bridge';

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  fabrics?: MatterBridgeFabric[];
  /** The config could not be read: an empty list is then not "nothing is configured". */
  isUnread?: boolean;
}

export interface PartProps {
  part: MatterBridgePart;
}

export interface DeviceNameProps extends PartProps {
  /** One line, the zone beside the name: the way it stands over a part on a phone. */
  isLine?: boolean;
}

export interface ChannelProps {
  channel: MatterBridgeChannel;
}

export interface PartAppsProps extends PartProps {
  fabrics: MatterBridgeFabric[];
}

export type PartDetailsProps = PartAppsProps;
