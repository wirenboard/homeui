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

export interface ChannelProps {
  channel: MatterBridgeChannel;
}

export interface PartSeenByProps extends PartProps {
  fabrics: MatterBridgeFabric[];
  /** On a phone there is no column heading to say what the line is about. */
  isLabeled?: boolean;
}

export type PartDetailsProps = Omit<PartSeenByProps, 'isLabeled'>;
