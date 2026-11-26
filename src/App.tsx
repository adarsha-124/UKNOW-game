import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameTable } from './components/GameTable';
import { LobbyScreen } from './components/LobbyScreen';
import { OrientationOverlay } from './components/OrientationOverlay';
import { RulesModal } from './components/RulesModal';
import type { ClientAction, ClientGameView } from './engine/types';
import { useViewportControls } from './hooks/useViewportControls';
import { connectToRoom } from './services/multiplayer/createTransport';
import type { RoomTransport, TransportKind } from './services/multiplayer/types';
import {
  clearSavedRoom,
  generateRoomCode,
  getSavedPlayerName,
  getSavedRoom,
  saveActiveRoom,
  savePlayerName,
  type SavedRoomSession,
} from './services/session';

export const App: React.FC = () => {
  const [playerName, setPlayerName] = useState<string>(() => getSavedPlayerName() || 'Player');
  const [savedRoom, setSavedRoom] = useState<SavedRoomSession | null>(() => getSavedRoom());
  const [view, setView] = useState<ClientGameView | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  const transportRef = useRef<RoomTransport | null>(null);
  const [transportKind, setTransportKind] = useState<TransportKind | null>(null);
  const {
    isFullscreen,
    isPortraitMobile,
    isShortLandscape,
    toggleFullscreen,
    enterFullscreenAndRotate,
  } = useViewportControls();

  const handleNameChange = (name: string) => {
    setPlayerName(name);
    savePlayerName(name);
  };

  const joinRoomFlow = useCallback(
    async (
      code: string,
      isCreator: boolean,
      preferredMode?: TransportKind | 'auto',
    ) => {
      setError(null);
      setConnecting(true);

      transportRef.current?.disconnect();
      transportRef.current = null;

      try {
        const transport = await connectToRoom({
          roomCode: code.toUpperCase(),
          playerName: playerName.trim() || 'Player',
          isCreator,
          preferredMode,
          events: {
            onStateChange: (nextView) => {
              setView(nextView);
              setError(null);
            },
            onError: (msg) => {
              setError(msg);
            },
          },
        });

        transportRef.current = transport;
        setTransportKind(transport.kind);
        saveActiveRoom(transport.roomCode, transport.kind);
        setSavedRoom({ roomCode: transport.roomCode, mode: transport.kind, updatedAt: Date.now() });

        // Sync URL query param for easy copy-paste sharing
        const nextUrl = `${window.location.pathname}?room=${transport.roomCode}`;
        window.history.replaceState({}, '', nextUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to connect to room.');
      } finally {
        setConnecting(false);
      }
    },
    [playerName],
  );

  // Auto-join from ?room=XXXXXX URL parameter on load, or reconnect saved room
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room')?.trim().toUpperCase();
    if (urlRoom) {
      const saved = getSavedRoom();
      const isSameSaved = saved?.roomCode === urlRoom;
      void joinRoomFlow(urlRoom, false, isSameSaved ? saved.mode : undefined);
    }

    return () => {
      transportRef.current?.disconnect();
    };
    // Run only once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDispatch = useCallback((action: ClientAction) => {
    setError(null);
    void transportRef.current?.dispatch(action);
  }, []);

  const handleLeave = useCallback(() => {
    transportRef.current?.disconnect();
    transportRef.current = null;
    setTransportKind(null);
    setView(null);
    setError(null);
    clearSavedRoom();
    setSavedRoom(null);
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  return (
    <>
      {!view || view.phase === 'lobby' ? (
        <LobbyScreen
          playerName={playerName}
          onChangeName={handleNameChange}
          savedRoom={savedRoom}
          roomState={view}
          transportKind={transportKind}
          connecting={connecting}
          error={error}
          onCreateOnlineRoom={() => void joinRoomFlow(generateRoomCode(), true)}
          onCreateSoloRoom={() => void joinRoomFlow(generateRoomCode(), true, 'local')}
          onJoinRoom={(code) => void joinRoomFlow(code, false)}
          onRejoinSaved={() => {
            if (savedRoom) {
              void joinRoomFlow(savedRoom.roomCode, false, savedRoom.mode);
            }
          }}
          onAddBot={() => handleDispatch({ type: 'ADD_BOT' })}
          onRemoveBot={(botId) => handleDispatch({ type: 'REMOVE_BOT', botId })}
          onStartGame={() => handleDispatch({ type: 'START_GAME' })}
          onLeaveRoom={handleLeave}
          onOpenRules={() => setShowRules(true)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          isShortLandscape={isShortLandscape}
        />
      ) : (
        <GameTable
          view={view}
          onAction={handleDispatch}
          onLeave={handleLeave}
          onOpenRules={() => setShowRules(true)}
          error={error}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          isShortLandscape={isShortLandscape}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {isPortraitMobile && (
        <OrientationOverlay onEnterFullscreenAndRotate={() => void enterFullscreenAndRotate()} />
      )}
    </>
  );
};

export default App;
