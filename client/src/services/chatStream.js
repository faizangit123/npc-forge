// Only a server 'done' event confirms that the complete answer was saved.
export async function readChatStream(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Chat ended before the reply was saved. Please retry.');
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop();
      for (const part of parts) {
        const event = part.match(/^event: *(.*)$/m)?.[1];
        const payload = part.match(/^data: *(.*)$/m)?.[1];
        if (!event || !payload) continue;
        const data = JSON.parse(payload);
        if (event === 'error') throw new Error(data.error || 'Unknown server error');
        if (event === 'done') return data;
        onEvent(event, data);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
