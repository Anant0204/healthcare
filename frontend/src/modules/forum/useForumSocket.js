import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getAccessToken } from '@/services/apiClient';
import { fetchCurrentUser } from '@/services/authService';

const RETRY_DELAY_MS = 5000;

// '' (same origin) for a relative API URL, otherwise the API's origin.
function getSocketUrl() {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || '/api';
  return new URL(apiUrl, window.location.origin).origin;
}

/**
 * Keeps a live forum connection while the calling page is open.
 * `onConnect` runs on every (re)connection, so pages reload there and pick up anything missed offline.
 *
 * @param {{ topicId?: string, onConnect: () => void, events: Record<string, (payload: any) => void> }} options
 * @returns {boolean} whether live updates are currently connected
 */
export function useForumSocket({ topicId, onConnect, events }) {
  const [connected, setConnected] = useState(false);
  const latest = useRef({ onConnect, events });
  useEffect(() => {
    latest.current = { onConnect, events };
  });

  useEffect(() => {
    let closed = false;
    let retryTimer;
    const socket = io(getSocketUrl(), {
      auth: (cb) => cb({ token: getAccessToken() }),
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      forceNew: true,
    });

    // The server rejects or drops sockets whose access token expired. A normal API call refreshes
    // the token (or signs the user out if the session is over), then we connect again.
    async function reauthenticate() {
      try {
        await fetchCurrentUser();
        if (!closed) socket.connect();
      } catch (err) {
        const signedOut = !getAccessToken() || err.status === 401 || err.status === 403;
        if (!closed && !signedOut) retryTimer = setTimeout(reauthenticate, RETRY_DELAY_MS);
      }
    }

    socket.on('connect', () => {
      setConnected(true);
      if (topicId) {
        // Join first, then load: nothing sent in between can be missed.
        socket.emit('forum:join', topicId, () => latest.current.onConnect());
      } else {
        latest.current.onConnect();
      }
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      if (reason === 'io server disconnect') reauthenticate();
    });
    socket.on('connect_error', (err) => {
      // Network failures keep socket.active true and are retried by the client itself.
      if (socket.active) return;
      if (err.message === 'UNAUTHORIZED') {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(reauthenticate, 1000);
      }
    });
    socket.onAny((event, payload) => latest.current.events[event]?.(payload));

    return () => {
      closed = true;
      clearTimeout(retryTimer);
      socket.disconnect();
    };
  }, [topicId]);

  return connected;
}
