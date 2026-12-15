import type { PropsWithChildren } from 'react';
import type {
  MatterBridgeDeviceStructure, MatterBridgeFabric, MatterBridgeMatterTypeChoice,
  MatterBridgeMatterTypeLock, MatterBridgeMatterTypeRefusal, MatterBridgePart, MatterBridgePartKey, MatterBridgeParts,
  MatterBridgePassedChannel,
} from '@/stores/matter-bridge';
import type { MatterName } from '../../types';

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
  matterName: MatterName | null;
}

export interface TruncatedNameProps extends PropsWithChildren {
  matterName: MatterName | null;
  fullName: string;
}

export interface TruncationMarkProps {
  fullName: string;
}

export interface ChannelProps {
  channel: MatterBridgePassedChannel;
}

export interface PartWithFabricsProps extends PartProps {
  fabrics: MatterBridgeFabric[];
}

export interface PartDetailsProps extends PartWithFabricsProps {
  matterTypes?: MatterTypeChoiceState;
}

export interface MatterTypeProps extends PartProps {
  matterTypes: MatterTypeChoiceState;
}
