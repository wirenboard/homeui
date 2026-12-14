import type { PropsWithChildren } from 'react';
import type {
  MatterBridgeDeviceStructure, MatterBridgeEndpoint, MatterBridgeFabric, MatterBridgePart, MatterBridgeParts,
  MatterBridgePassedChannel,
} from '@/stores/matter-bridge';

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  fabrics?: MatterBridgeFabric[];
  isUnread?: boolean;
  structure: MatterBridgeDeviceStructure;
}

export interface PartProps {
  part: MatterBridgePart;
}

export interface DeviceNameProps extends PartProps {
  matterName: MatterBridgeEndpoint | null;
}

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
