import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

interface UserKeys {
  userId: string;
  exchange: string; // 'binance' or 'bybit'
  encryptedApiKey: string;
  encryptedApiSecret: string;
}

interface WalletAsset {
  symbol: string;
  total: number;
  available: number;
  inOrder: number;
}

interface OrderRecord {
  id: string;
  userId: string;
  date: string;
  pair: string;
  type: string; // 'Limit' | 'Market'
  side: string; // 'Buy' | 'Sell'
  price: number;
  amount: number;
  filled: string;
  total: number;
  status: 'Open' | 'Filled' | 'Cancelled';
}

interface TradeRecord {
  id: string;
  userId: string;
  date: string;
  pair: string;
  side: string;
  price: number;
  amount: number;
  fee: string;
  total: number;
}

interface DatabaseSchema {
  keys: { [userId: string]: UserKeys };
  wallets: { [userId: string]: WalletAsset[] };
  orders: OrderRecord[];
  trades: TradeRecord[];
}

const DB_FILE_PATH = path.join(process.cwd(), 'data-nexus-db.json');

// --- ENCRYPTION HELPERS ---
const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY = crypto.scryptSync(process.env.API_ENCRYPTION_KEY || 'NEXUS-STATIC-SALT-67384', 'salt', 32);
const IV_LENGTH = 16;

export function encrypt(text: string): string {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  } catch (error) {
    console.error('Encryption failed:', error);
    throw new Error('Encryption failed');
  }
}

export function decrypt(text: string): string {
  try {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift()!, 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString('utf8');
  } catch (error) {
    console.error('Decryption failed. Confirm encryption key is matching:', error);
    throw new Error('Decryption failed');
  }
}

// --- DATABASE HELPERS ---
function initDatabase(): DatabaseSchema {
  const defaultWallet = [
    { symbol: 'USDT', total: 10000.0, available: 10000.0, inOrder: 0.0 },
    { symbol: 'BTC', total: 0.05, available: 0.05, inOrder: 0.0 },
    { symbol: 'ETH', total: 1.5, available: 1.5, inOrder: 0.0 },
    { symbol: 'BNB', total: 10.0, available: 10.0, inOrder: 0.0 },
  ];

  const db: DatabaseSchema = {
    keys: {},
    wallets: {
      'guest@nexus.com': defaultWallet,
    },
    orders: [
      { id: 'mock-1', userId: 'guest@nexus.com', date: '2026-05-22 14:30:00', pair: 'BTC/USDT', type: 'Limit', side: 'Buy', price: 62500, amount: 0.05, filled: '0.00%', total: 3125.00, status: 'Open' },
      { id: 'mock-2', userId: 'guest@nexus.com', date: '2026-05-22 12:15:22', pair: 'ETH/USDT', type: 'Limit', side: 'Sell', price: 3450, amount: 2.5, filled: '12.50%', total: 8625.00, status: 'Open' },
    ],
    trades: [
      { id: 'trade-1', userId: 'guest@nexus.com', date: '2026-05-21 10:20:05', pair: 'BNB/USDT', side: 'Buy', price: 580.20, amount: 5, fee: '0.0075 BNB', total: 2901.00 },
    ]
  };

  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write initial database:', err);
  }
  return db;
}

export function loadDatabase(): DatabaseSchema {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const data = fs.readFileSync(DB_FILE_PATH, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Failed to read database file, reinitializing', error);
  }
  return initDatabase();
}

export function saveDatabase(db: DatabaseSchema): void {
  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch (error) {
    console.error('Failed to save database file', error);
  }
}
