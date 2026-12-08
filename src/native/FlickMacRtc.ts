import {
  NativeEventEmitter,
  NativeModules,
  requireNativeComponent,
  type HostComponent,
  type ViewProps,
} from 'react-native';
import { isMacCatalyst } from '@/src/utils/tv';

type Sdp = { type?: string; sdp?: string };

type FlixMacRtcNative = {
  join: () => Promise<boolean>;
  leave: () => Promise<boolean>;
  createOffer: (peerId: string, iceRestart: boolean) => Promise<Sdp>;
  setRemote: (peerId: string, type: string, sdp: string) => Promise<boolean>;
  createAnswer: (peerId: string) => Promise<Sdp>;
  addIce: (
    peerId: string,
    candidate: string,
    sdpMid: string | null,
    sdpMLineIndex: number | null,
  ) => Promise<boolean>;
  closePeer: (peerId: string) => Promise<boolean>;
  setMuted: (muted: boolean) => Promise<boolean>;
  setCamOff: (camOff: boolean) => Promise<boolean>;
  setPeerName: (peerId: string, name: string) => Promise<boolean>;
  addListener: (event: string) => void;
  removeListeners: (count: number) => void;
};

const native = NativeModules.FlixMacRtc as FlixMacRtcNative | undefined;

export const macRtcAvailable = isMacCatalyst && native != null;

export const FlixMacRtc = native;

export const macRtcEmitter = native ? new NativeEventEmitter(native) : null;

export const FlixMacRtcView = (
  isMacCatalyst
    ? requireNativeComponent<ViewProps>('FlixMacRtcView')
    : null
) as HostComponent<ViewProps> | null;
