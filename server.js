// server.js - "Hackii" OpenSSL-based RNG server
import express from 'express';
import http from 'http';
import { Server as IOServer } from 'socket.io';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new IOServer(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Keep last state so new clients can see upcoming/revealed values
let lastState = {
  minuteBoundaryISO: null,
  previewAtISO: null,
  preview: null,
  revealAtISO: null,
  reveal: null
};

function msUntilNextPreview() {
  const now = Date.now();
  const nextMinute = Math.ceil(now / 60000) * 60000;
  const previewTime = nextMinute - 40000; // 40 seconds before
  return previewTime - now;
}

function deriveDigitFromBytes(buf) {
  // take first 8 bytes as bigint, mod 10
  const slice = buf.slice(0, 8);
  let n = 0n;
  for (let b of slice) {
    n = (n << 8n) + BigInt(b);
  }
  return Number(n % 10n);
}

async function computeOpenSSLDigit() {
  // generate 32 secure bytes using Node's crypto (OpenSSL-backed)
  const buf = crypto.randomBytes(32);
  const hex = buf.toString('hex');
  const digit = deriveDigitFromBytes(buf);
  return { digit, hex };
}

async function scheduleLoop() {
  try {
    const ms = msUntilNextPreview();
    const wait = Math.max(0, ms);
    console.log('Scheduling next preview in', wait, 'ms');
    setTimeout(async () => {
      const nextMinute = Math.ceil(Date.now() / 60000) * 60000;
      const previewAt = new Date(nextMinute - 40000);
      const revealAt = new Date(nextMinute);

      const result = await computeOpenSSLDigit();

      lastState = {
        minuteBoundaryISO: new Date(nextMinute).toISOString(),
        previewAtISO: previewAt.toISOString(),
        preview: result,
        revealAtISO: revealAt.toISOString(),
        reveal: result
      };

      // emit preview
      io.emit('preview', {
        minuteBoundary: lastState.minuteBoundaryISO,
        previewAt: lastState.previewAtISO,
        digit: result.digit,
        hex: result.hex
      });

      console.log('Emitted preview for', lastState.minuteBoundaryISO, 'digit', result.digit);

      // schedule reveal after 40s
      const delayToReveal = revealAt.getTime() - Date.now();
      setTimeout(() => {
        io.emit('reveal', {
          minuteBoundary: lastState.minuteBoundaryISO,
          revealAt: lastState.revealAtISO,
          digit: lastState.reveal.digit,
          hex: lastState.reveal.hex
        });
        console.log('Emitted reveal for', lastState.minuteBoundaryISO, 'digit', lastState.reveal.digit);
      }, Math.max(0, delayToReveal));

      // loop
      scheduleLoop();
    }, wait + 10);
  } catch (e) {
    console.error('scheduleLoop error', e);
    setTimeout(scheduleLoop, 5000);
  }
}

io.on('connection', (socket) => {
  console.log('client connected', socket.id);
  socket.emit('state', lastState);
  socket.on('disconnect', ()=> console.log('client disconnected', socket.id));
});

server.listen(PORT, () => {
  console.log('Hackii OpenSSL RNG server listening on', PORT);
  scheduleLoop();
});
