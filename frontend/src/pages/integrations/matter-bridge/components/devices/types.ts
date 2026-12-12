import type { PropsWithChildren } from 'react';
import type {
  MatterBridgeDeviceStructure, MatterBridgeEndpoint, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
  MatterBridgePassedChannel,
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

export interface DeviceNameProps extends PartProps {
  /** What the apps get as the name of the device, or null where they get none or the page names it itself. */
  matterName: MatterBridgeEndpoint | null;
}

/** A name the apps get, the name it was cut from beside it. */
export interface MatterNamedProps extends PropsWithChildren {
  matterName: MatterBridgeEndpoint | null;
  fullName: string;
}

export interface NameCutProps {
  fullName: string;
}

export interface ChannelProps {
  channel: MatterBridgePassedChannel;
}

export interface PartMissedByProps extends PartProps {
  fabrics: MatterBridgeFabric[];
}

export type PartDetailsProps = PartMissedByProps;
