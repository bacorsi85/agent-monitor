# 🚀 Next Steps to Complete Integration

El dashboard base está listo. Ahora hay que conectar las fuentes de datos reales.

## Status Actual

✅ **Completado:**
- Estructura del proyecto
- UI components (Dashboard, AgentCard)
- TypeScript types
- Claude Code JSONL parser (lógica lista)
- OpenClaw hooks (estructura lista)

❌ **Falta implementar:**
- Backend service para file watching (Claude Code)
- OpenClaw Gateway API integration
- WebSocket connection

---

## Opción A: Backend Service con WebSocket (RECOMENDADO)

### 1. Crear servidor Node.js

```bash
mkdir server
cd server
npm init -y
npm install express ws cors
npm install -D @types/express @types/ws @types/node tsx
```

### 2. Server implementation

```typescript
// server/index.ts
import express from 'express';
import { WebSocketServer } from 'ws';
import { ClaudeCodeWatcher } from '../src/parsers/claudeCodeParser';

const app = express();
const PORT = 3001;
const WS_PORT = 8080;

// WebSocket server for Claude Code sessions
const wss = new WebSocketServer({ port: WS_PORT });
const claudeWatcher = new ClaudeCodeWatcher();

claudeWatcher.subscribe((sessions) => {
  const message = JSON.stringify({ 
    type: 'claude-sessions', 
    data: sessions 
  });
  
  wss.clients.forEach(client => {
    if (client.readyState === 1) { // OPEN
      client.send(message);
    }
  });
});

// REST API for OpenClaw sub-agents
app.get('/api/subagents', async (req, res) => {
  try {
    // Call OpenClaw Gateway
    const response = await fetch('http://localhost:GATEWAY_PORT/api/subagents', {
      headers: {
        'Authorization': `Bearer ${process.env.OPENCLAW_TOKEN}`
      }
    });
    
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch subagents' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server running on port ${WS_PORT}`);
});
```

### 3. Update frontend hooks

**`useClaudeCodeAgents.ts`:**

```typescript
useEffect(() => {
  const ws = new WebSocket('ws://localhost:8080');
  
  ws.onmessage = (event) => {
    const { type, data } = JSON.parse(event.data);
    if (type === 'claude-sessions') {
      const mappedAgents = data.map(mapClaudeSessionToAgent);
      setAgents(mappedAgents);
      setIsLoading(false);
    }
  };

  ws.onerror = (error) => {
    setError('WebSocket connection failed');
    console.error(error);
  };

  return () => ws.close();
}, []);
```

**`useOpenClawAgents.ts`:**

```typescript
const response = await fetch('http://localhost:3001/api/subagents');
```

### 4. Start everything

```bash
# Terminal 1: Backend server
cd server && tsx index.ts

# Terminal 2: Frontend
npm run dev
```

---

## Opción B: Solo OpenClaw (sin Claude Code)

Si por ahora solo querés OpenClaw:

### 1. Update `useOpenClawAgents.ts`

```typescript
const fetchAgents = async () => {
  // Opción 1: Direct Gateway API
  const response = await fetch('http://localhost:GATEWAY_PORT/...', {
    headers: { 'Authorization': `Bearer ${token}` }
  });

  // Opción 2: Via exec tool (current session)
  // Llamar a OpenClaw tools desde el frontend no es directo
  // Mejor usar backend proxy
};
```

### 2. Disable Claude Code

En `useAgents.ts`:

```typescript
// Comment out Claude Code
// const claudeData = useClaudeCodeAgents();

// Return only OpenClaw
return {
  agents: openclawData.agents,
  // ...
};
```

---

## Opción C: Full Electron App (como Pixel Agents original)

Si querés un desktop app standalone:

```bash
npm install -D electron electron-builder
```

Esto te permite usar `fs.watch` directamente sin backend separado.

---

## 🎯 Recomendación

**Para empezar rápido:**
1. Usá **Opción B** (solo OpenClaw)
2. Testeá que funcione con sub-agents reales
3. Si te gusta, agregá backend (Opción A) para Claude Code

**Para producto final:**
- Opción A (backend service) es la más flexible
- Funciona en browser, mobile, etc.
- Fácil de extender con más fuentes

---

## Testing

### OpenClaw Sub-Agent Test

```bash
# In OpenClaw session
sessions_spawn task="Test agent monitor dashboard"
```

Deberías ver el agente aparecer en el dashboard.

### Claude Code Test

```bash
claude --session-id test-monitor
```

Si el backend está corriendo, debería aparecer en el dashboard.

---

**¿Por dónde querés seguir?** 🔥
