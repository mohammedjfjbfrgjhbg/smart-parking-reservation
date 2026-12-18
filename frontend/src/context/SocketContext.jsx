import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext({ socket: null, connected: false });

function getSocketUrl() {
  const explicit = (import.meta.env.VITE_SOCKET_URL || '').trim();
  const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();
  const candidate = explicit || apiUrl.replace(/\/api\/?$/, '');
  const isRemoteClient =
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (isRemoteClient && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(candidate)) {
    return window.location.origin;
  }
  return candidate || window.location.origin;
}

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const instance = io(getSocketUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    instance.on('connect', () => {
      setConnected(true);
      if (user?.id || user?._id) {
        instance.emit('join:user', user.id || user._id);
      }
      if (user?.role === 'admin') {
        instance.emit('join:admin');
      }
    });

    instance.on('disconnect', () => {
      setConnected(false);
    });

    setSocket(instance);
    return () => {
      instance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?.id, user?._id, user?.role]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
