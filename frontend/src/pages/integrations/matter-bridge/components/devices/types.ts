import type {
  MatterBridgeChannel, MatterBridgeDeviceStructure, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
} from '@/stores/matter-bridge';

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  fabrics?: MatterBridgeFabric[];
  /** Config or device metadata unread: an empty list then says nothing. */
  isUnread?: boolean;
  structure: MatterBridgeDeviceStructure;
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
