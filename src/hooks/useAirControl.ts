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
  | { action: 'disconnect' };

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

/**
 * Host side: generates PIN, listens for air commands
 */
export function useAirControlHost() {
  const [pin, setPin] = useState<string | null>(null);
  const [isRemoteControlled, setIsRemoteControlled] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const commandHandlerRef = useRef<((cmd: AirCommand) => void) | null>(null);
  const stateSnapshotRef = useRef<AirStatePayload | null>(null);

  const createSession = useCallback(async () => {
    const newPin = generatePin();
    // Clean up old sessions first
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

    // Subscribe to realtime broadcast channel
    const channel = supabase.channel(`air-${newPin}`, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'command' }, ({ payload }) => {
      const cmd = payload as AirCommand;
      if (cmd.action === 'connect') {
        setIsRemoteControlled(true);
        // Immediately broadcast current state so the controller gets it
        stateSnapshotRef.current && channel.send({
          type: 'broadcast',
          event: 'state',
          payload: stateSnapshotRef.current,
        });
      } else if (cmd.action === 'disconnect') {
        setIsRemoteControlled(false);
      } else {
        commandHandlerRef.current?.(cmd);
      }
    });

    await channel.subscribe();
    channelRef.current = channel;

    return newPin;
  }, []);

  const broadcastState = useCallback((state: AirStatePayload) => {
    stateSnapshotRef.current = state;
    channelRef.current?.send({
      type: 'broadcast',
      event: 'state',
      payload: state,
    });
  }, []);

  const destroySession = useCallback(async () => {
    if (pin) {
      await supabase.from('demo_control_sessions' as any).delete().eq('pin', pin);
    }
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    setPin(null);
    setIsRemoteControlled(false);
    stateSnapshotRef.current = null;
  }, [pin]);

  /**
   * Stop remote control: kick controller, regenerate PIN, keep session alive
   */
  const stopRemoteControl = useCallback(async () => {
    // Tell controller it's been kicked
    channelRef.current?.send({
      type: 'broadcast',
      event: 'kicked',
      payload: {},
    });
    // Tear down old channel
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

    // Re-subscribe on new channel
    const channel = supabase.channel(`air-${newPin}`, {
      config: { broadcast: { self: false } },
    });
    channel.on('broadcast', { event: 'command' }, ({ payload }) => {
      const cmd = payload as AirCommand;
      if (cmd.action === 'connect') {
        setIsRemoteControlled(true);
        stateSnapshotRef.current && channel.send({
          type: 'broadcast',
          event: 'state',
          payload: stateSnapshotRef.current,
        });
      } else if (cmd.action === 'disconnect') {
        setIsRemoteControlled(false);
      } else {
        commandHandlerRef.current?.(cmd);
      }
    });
    await channel.subscribe();
    channelRef.current = channel;
  }, [pin]);

  const onCommand = useCallback((handler: (cmd: AirCommand) => void) => {
    commandHandlerRef.current = handler;
  }, []);

  useEffect(() => {
    return () => {
      channelRef.current?.unsubscribe();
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
 * Stays in lobby until state is received (i.e. controller has joined and host is broadcasting).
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

    const channel = supabase.channel(`air-view-${pin}-${Date.now()}`, {
      config: { broadcast: { self: false } },
    });

    // Listen on the same channel name as the controller
    const controlChannel = supabase.channel(`air-${pin}`, {
      config: { broadcast: { self: false } },
    });

    controlChannel.on('broadcast', { event: 'state' }, ({ payload }) => {
      const s = payload as AirStatePayload;
      setState(s);
      if (s.isDemoActive) setInLobby(false);
    });

    controlChannel.on('broadcast', { event: 'kicked' }, () => {
      controlChannel.unsubscribe();
      channelRef.current = null;
      setConnected(false);
      setState(null);
      setInLobby(true);
    });

    await controlChannel.subscribe();
    channelRef.current = controlChannel;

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
