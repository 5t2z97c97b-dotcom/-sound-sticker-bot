import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from '@whiskeysockets/baileys';

import pino from 'pino';
import qrcode from 'qrcode-terminal';
import fs from 'fs';

const logger = pino({ level: 'silent' });

const menu = `
╔════════════════════╗
   🔊 SOUND STICKER BOT
╚════════════════════╝

Selamat datang!

Pilih koleksi suara:

😂 1. Meme Lucu
🔥 2. Sound Viral
🎌 3. Anime
🎮 4. Gaming
🎵 5. DJ Remix
🐱 6. Suara Hewan
💀 7. Dark Humor
🔊 8. Efek Suara

Ketik perintah:

!meme
!viral
!anime
!gaming
!dj
!hewan
!dark
!efek

Ketik !menu untuk melihat menu.
`;

const sounds = {
  '!meme': 'sounds/meme.mp3',
  '!viral': 'sounds/viral.mp3',
  '!anime': 'sounds/anime.mp3',
  '!gaming': 'sounds/gaming.mp3',
  '!dj': 'sounds/dj.mp3',
  '!hewan': 'sounds/hewan.mp3',
  '!dark': 'sounds/dark.mp3',
  '!efek': 'sounds/efek.mp3'
};

async function startBot() {
  const { state, saveCreds } =
    await useMultiFileAuthState('./session');

  const sock = makeWASocket({
    auth: state,
    logger,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      console.log('SOUND STICKER BOT AKTIF!');
    }

    if (connection === 'close') {
      const status =
        lastDisconnect?.error?.output?.statusCode;

      if (status !== DisconnectReason.loggedOut) {
        setTimeout(startBot, 5000);
      } else {
        console.log('Login ulang diperlukan.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;

      if (!jid || jid === 'status@broadcast') continue;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        '';

      const command = text.trim().toLowerCase();

      if (command === '!menu') {
        await sock.sendMessage(jid, { text: menu });
        continue;
      }

      if (sounds[command]) {
        const file = sounds[command];

        if (!fs.existsSync(file)) {
          await sock.sendMessage(jid, {
            text: 'Maaf, koleksi suara ini belum tersedia.'
          });
          continue;
        }

        await sock.sendMessage(jid, {
          audio: fs.readFileSync(file),
          mimetype: 'audio/mpeg',
          fileName: command.substring(1) + '.mp3'
        });

        continue;
      }

      if (command.startsWith('!')) {
        await sock.sendMessage(jid, {
          text: 'Perintah tidak ditemukan. Ketik !menu.'
        });
      }
    }
  });
}

startBot().catch(console.error);
