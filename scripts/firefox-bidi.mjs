import { once } from 'node:events';

export async function connectFirefox() {
  const socket = new WebSocket(`ws://127.0.0.1:${process.env.BIDI_PORT ?? 9229}/session`);
  await once(socket, 'open');
  let sequence = 0;
  const command = async (method, params = {}) => {
    const id = ++sequence;
    socket.send(JSON.stringify({ id, method, params }));
    for (;;) {
      const [event] = await once(socket, 'message', { signal: AbortSignal.timeout(15000) });
      const response = JSON.parse(event.data);
      if (response.id !== id) continue;
      if (response.type !== 'success') throw new Error(`${method}: ${response.message}`);
      return response.result;
    }
  };
  return { command, close: () => socket.close() };
}
