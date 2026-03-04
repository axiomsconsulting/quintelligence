import { useEffect, useRef, useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type AirCommand = 
  | { action: 'next' }
  | { action: 'prev' }
  | { action: 'pause' }
  | { action: 'resume' }
  | { action: 'stop' }
  | { action: 'jumpTo'; index: number }
  | { action: 'addTime'; seconds: number }
  | { action: 'resetElapsed' }
  | { action: 'restart' }
  | { action: 'connect' }
  | { action: 'disconnect' }
  | { action: 'requestState' };

export interface AirStatePayload {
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

function generatePin(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

/** How often the host re-broadcasts state (ms) */
const HEARTBEAT_INTERVAL = 2000;

/**
 * Host side: generates PIN, listens for air commands, heartbeats state
 */
export function useAirControlHost() {
  const [pin, setPin] = useState<string | null>(null);
  const [isRemoteControlled, setIsRemoteControlled] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const commandHandlerRef = useRef<((cmd: AirCommand) => void) | null>(null);
  const stateSnapshotRef = useRef<AirStatePayload | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendState = useCallback(() => {
    if (stateSnapshotRef.current && channelRef.current) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'state',
        payload: stateSnapshotRef.current,
      });
    }
  }, []);

  const startHeartbeat = useCallback(() => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = setInterval(sendState, HEARTBEAT_INTERVAL);
  }, [sendState]);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const setupChannel = useCallback((channelName: string) => {
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'command' }, ({ payload }) => {
      const cmd = payload as AirCommand;
      if (cmd.action === 'connect') {
        setIsRemoteControlled(true);
        // Send state immediately + after short delay to beat race conditions
        sendState();
        setTimeout(sendState, 300);
        setTimeout(sendState, 800);
      } else if (cmd.action === 'disconnect') {
        setIsRemoteControlled(false);
      } else if (cmd.action === 'requestState') {
        // Any client can request a fresh state push
        sendState();
      } else {
        commandHandlerRef.current?.(cmd);
      }
    });

    return channel;
  }, [sendState]);

  const createSession = useCallback(async () => {
    const newPin = generatePin();
    // Clean up old sessions
    await supabase.from('demo_control_sessions' as any).delete().eq('is_active', false);
    
    const { error } = await supabase.from('demo_control_sessions' as any).insert({
      pin: newPin,
      is_active: true,
    });
    
    if (error) {
      console.error('Failed to create air control session:', error);
      return null;
    }

    setPin(newPin);

    const channel = setupChannel(`air-${newPin}`);
    await channel.subscribe();
    channelRef.current = channel;

    // Start heartbeat so late-joiners always get state
    startHeartbeat();

    return newPin;
  }, [setupChannel, startHeartbeat]);

  const broadcastState = useCallback((state: AirStatePayload) => {
    stateSnapshotRef.current = state;
    // Immediate send (heartbeat handles periodic re-sends)
    sendState();
  }, [sendState]);

  const destroySession = useCallback(async () => {
    stopHeartbeat();
    if (pin) {
      await supabase.from('demo_control_sessions' as any).delete().eq('pin', pin);
    }
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    setPin(null);
    setIsRemoteControlled(false);
    stateSnapshotRef.current = null;
  }, [pin, stopHeartbeat]);

  const stopRemoteControl = useCallback(async () => {
    // Tell all clients they're kicked
    channelRef.current?.send({
      type: 'broadcast',
      event: 'kicked',
      payload: {},
    });
    stopHeartbeat();
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    setIsRemoteControlled(false);

    // Delete old session, create new one with new PIN
    if (pin) {
      await supabase.from('demo_control_sessions' as any).delete().eq('pin', pin);
    }
    const newPin = generatePin();
    await supabase.from('demo_control_sessions' as any).insert({ pin: newPin, is_active: true });
    setPin(newPin);

    const channel = setupChannel(`air-${newPin}`);
    await channel.subscribe();
    channelRef.current = channel;
    startHeartbeat();
  }, [pin, setupChannel, startHeartbeat, stopHeartbeat]);

  const onCommand = useCallback((handler: (cmd: AirCommand) => void) => {
    commandHandlerRef.current = handler;
  }, []);

  useEffect(() => {
    return () => {
      channelRef.current?.unsubscribe();
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, []);

  return { pin, isRemoteControlled, createSession, destroySession, stopRemoteControl, broadcastState, onCommand };
}

/**
 * Client side (/air page): connects to a PIN session
 */
export function useAirControlClient() {
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<AirStatePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const connect = useCallback(async (pin: string) => {
    setError(null);
    
    const { data, error: dbError } = await supabase
      .from('demo_control_sessions' as any)
      .select('id')
      .eq('pin', pin)
      .eq('is_active', true)
      .maybeSingle();

    if (dbError || !data) {
      setError('Invalid or expired PIN');
      return false;
    }

    const channel = supabase.channel(`air-${pin}`, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'state' }, ({ payload }) => {
      setState(payload as AirStatePayload);
    });

    channel.on('broadcast', { event: 'kicked' }, () => {
      channel.unsubscribe();
      channelRef.current = null;
      setConnected(false);
      setState(null);
    });

    await channel.subscribe();
    channelRef.current = channel;

    // Notify host we connected
    channel.send({
      type: 'broadcast',
      event: 'command',
      payload: { action: 'connect' } as AirCommand,
    });

    // Request state after a short delay to ensure host processes connect first
    setTimeout(() => {
      channel.send({
        type: 'broadcast',
        event: 'command',
        payload: { action: 'requestState' } as AirCommand,
      });
    }, 500);

    setConnected(true);
    return true;
  }, []);

  const sendCommand = useCallback((cmd: AirCommand) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'command',
      payload: cmd,
    });
  }, []);

  const disconnect = useCallback(() => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'command',
      payload: { action: 'disconnect' } as AirCommand,
    });
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    setConnected(false);
    setState(null);
  }, []);

  useEffect(() => {
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, []);

  return { connected, state, error, connect, sendCommand, disconnect };
}

/**
 * View-only client (/view): connects to same PIN but sends no commands.
 * Stays in lobby until state is received with isDemoActive=true.
 * Uses heartbeat from host to stay in sync — no polling needed.
 */
export function useAirViewClient() {
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<AirStatePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inLobby, setInLobby] = useState(true);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const connect = useCallback(async (pin: string) => {
    setError(null);
    
    const { data, error: dbError } = await supabase
      .from('demo_control_sessions' as any)
      .select('id')
      .eq('pin', pin)
      .eq('is_active', true)
      .maybeSingle();

    if (dbError || !data) {
      setError('Invalid or expired PIN');
      return false;
    }

    // Subscribe to the SAME channel name as the controller — this is critical
    const channel = supabase.channel(`air-${pin}`, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'state' }, ({ payload }) => {
      const s = payload as AirStatePayload;
      setState(s);
      if (s.isDemoActive) setInLobby(false);
    });

    channel.on('broadcast', { event: 'kicked' }, () => {
      channel.unsubscribe();
      channelRef.current = null;
      setConnected(false);
      setState(null);
      setInLobby(true);
    });

    await channel.subscribe();
    channelRef.current = channel;

    // Request state from host (viewer doesn't send 'connect', just requests state)
    channel.send({
      type: 'broadcast',
      event: 'command',
      payload: { action: 'requestState' } as AirCommand,
    });
    // Retry after delay in case of race
    setTimeout(() => {
      channel.send({
        type: 'broadcast',
        event: 'command',
        payload: { action: 'requestState' } as AirCommand,
      });
    }, 600);

    setConnected(true);
    setInLobby(true);
    return true;
  }, []);

  const disconnect = useCallback(() => {
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    setConnected(false);
    setState(null);
    setInLobby(true);
  }, []);

  useEffect(() => {
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, []);

  return { connected, state, error, inLobby, connect, disconnect };
}
