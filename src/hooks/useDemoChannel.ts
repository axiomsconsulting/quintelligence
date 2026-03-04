import { useEffect, useRef, useCallback } from 'react';

export type DemoChannelMessage =
  | { type: 'state'; payload: DemoStatePayload }
  | { type: 'command'; action: 'next' | 'prev' | 'pause' | 'resume' | 'stop' | 'jumpTo' | 'dock' | 'addTime' | 'resetElapsed' | 'restart'; index?: number; seconds?: number }
  | { type: 'request-state' };

export interface DemoStatePayload {
  isDemoActive: boolean;
  isPaused: boolean;
  currentStepIndex: number;
  totalSteps: number;
  mode: 'automatic' | 'manual';
  countdown: number;
  elapsedTime: number;
  visitedSteps: number[];
  defaultDelay: number;
  steps: Array<{
    id: string;
    title: string;
    route: string;
    explanation: string;
    speakerNotes?: string;
    stepDelay?: number | null;
  }>;
}

const CHANNEL_NAME = 'demo-speaker';

export function useDemoChannelSender() {
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    channelRef.current = new BroadcastChannel(CHANNEL_NAME);
    return () => { channelRef.current?.close(); };
  }, []);

  const broadcast = useCallback((msg: DemoChannelMessage) => {
    channelRef.current?.postMessage(msg);
  }, []);

  const onCommand = useCallback((handler: (msg: DemoChannelMessage) => void) => {
    const ch = channelRef.current;
    if (!ch) return () => {};
    const listener = (e: MessageEvent) => handler(e.data);
    ch.addEventListener('message', listener);
    return () => ch.removeEventListener('message', listener);
  }, []);

  return { broadcast, onCommand };
}

export function useDemoChannelReceiver(onMessage: (msg: DemoChannelMessage) => void) {
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    channelRef.current = new BroadcastChannel(CHANNEL_NAME);
    const handler = (e: MessageEvent) => onMessage(e.data);
    channelRef.current.addEventListener('message', handler);
    
    // Request current state from sender on mount
    channelRef.current.postMessage({ type: 'request-state' });
    
    return () => {
      channelRef.current?.removeEventListener('message', handler);
      channelRef.current?.close();
    };
  }, [onMessage]);

  const send = useCallback((msg: DemoChannelMessage) => {
    channelRef.current?.postMessage(msg);
  }, []);

  return { send };
}
