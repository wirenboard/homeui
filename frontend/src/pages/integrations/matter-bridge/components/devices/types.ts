import type {
  MatterBridgeChannel, MatterBridgeDeviceStructure, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
} from '@/stores/matter-bridge';

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  fabrics?: MatterBridgeFabric[];
  /** The config could not be read: an empty list is then not "nothing is configured". */
  isUnread?: boolean;
  /** As the bridge gives the devices to Matter; absent from a bridge older than the page. */
  structure?: MatterBridgeDeviceStructure;
}

export interface PartProps {
  part: MatterBridgePart;
}

export interface ChannelProps {
  channel: MatterBridgeChannel;
}

export interface PartMissedByProps extends PartProps {
  fabrics: MatterBridgeFabric[];
}

export type PartDetailsProps = PartMissedByProps;
