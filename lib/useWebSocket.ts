import { useEffect, useRef, useState } from 'react';

interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

export function useWebSocket(url: string) {
  const [isConnected, setIsConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const messageHandlers = useRef<Map<string, (message: any) => void>>(new Map());
  const pingIntervalRef = useRef<any>(null);
  const reconnectTimeoutRef = useRef<any>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    const startPing = () => {
      if (pingIntervalRef.current) return;
      // Envia ping a cada 25s para manter tráfego e evitar idle timeout
      pingIntervalRef.current = setInterval(() => {
        try {
          if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
            console.log('Enviando ping');
          }
        } catch (e) {
          // Silencia erros ocasionais de envio durante transições
        }
      }, 50000);
    };

    const connect = () => {
      try {
        ws.current = new WebSocket(url);

        ws.current.onopen = () => {
          console.log('WebSocket conectado');
          setIsConnected(true);
          startPing();
        };

        ws.current.onclose = () => {
          console.log('WebSocket desconectado');
          setIsConnected(false);
          setClientId(null);
          clearTimers();
          // Tenta reconectar após 3s
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 3000);
        };

        ws.current.onerror = (error) => {
          console.error('Erro na conexão WebSocket:', error);
        };

        ws.current.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            
            switch (message.type) {
              case 'connection':
                setClientId(message.clientId);
                break;
                
              case 'new_message':
                // Notifica todos os handlers registrados para este tipo de mensagem
                const handlers = messageHandlers.current.get('new_message');
                if (handlers) {
                  handlers(message.message);
                }
                break;
              case 'pong':
                // opcional: lidar com pongs do servidor
                console.log('Recebendo pong');
                break;
            }
          } catch (error) {
            console.error('Erro ao processar mensagem WebSocket:', error);
          }
        };
      } catch (e) {
        console.error('Erro ao inicializar WebSocket:', e);
      }
    };

    connect();

    // Limpar conexão ao desmontar
    return () => {
      clearTimers();
      if (ws.current) {
        try { ws.current.close(); } catch {}
      }
    };
  }, [url]);

  // Função para se inscrever em atualizações de um chat
  const subscribeToChat = (chatId: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({
        type: 'subscribe_chat',
        chatId
      }));
    }
  };

  // Função para cancelar inscrição em atualizações de um chat
  const unsubscribeFromChat = (chatId: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({
        type: 'unsubscribe_chat',
        chatId
      }));
    }
  };

  // Função para registrar um handler para um tipo específico de mensagem
  const onMessage = (type: string, handler: (message: any) => void) => {
    messageHandlers.current.set(type, handler);
  };

  return {
    isConnected,
    clientId,
    subscribeToChat,
    unsubscribeFromChat,
    onMessage
  };
} 