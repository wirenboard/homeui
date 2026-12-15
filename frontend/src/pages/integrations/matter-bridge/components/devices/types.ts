import type { PropsWithChildren } from 'react';
import type {
  MatterBridgeDeviceStructure, MatterBridgeEndpoint, MatterBridgeFabric, MatterBridgeMatterTypeChoice,
  MatterBridgeMatterTypeLock, MatterBridgeMatterTypeRefusal, MatterBridgePart, MatterBridgePartKey, MatterBridgeParts,
  MatterBridgePassedChannel,
} from '@/stores/matter-bridge';

export interface MatterTypeChoiceState {
  choices: Record<string, MatterBridgeMatterTypeChoice[]>;
  locked: MatterBridgeMatterTypeLock | null;
  changingOf: MatterBridgePartKey | null;
  refusal: MatterBridgeMatterTypeRefusal | null;
  onChange: (_part: MatterBridgePart, _matterType: string) => void;
}

export interface DevicesCardProps {
  parts: MatterBridgeParts;
  fabrics?: MatterBridgeFabric[];
  isUnread?: boolean;
  structure: MatterBridgeDeviceStructure;
  matterTypes?: MatterTypeChoiceState;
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

export interface PartDetailsProps extends PartMissedByProps {
  matterTypes?: MatterTypeChoiceState;
}

export interface MatterTypeProps extends PartProps {
  matterTypes: MatterTypeChoiceState;
}
