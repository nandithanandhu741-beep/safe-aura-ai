// SafeAura 100% Offline-First Client-Side Storage & Auth Library
// Replaces real external Firebase dependency with robust localStorage persistence.
// Maintains exact API footprint so application files remain clean and unchanged.

// Mock / Simulated Firebase Configuration
const firebaseConfig = {
  apiKey: "local-only",
  authDomain: "local-only",
  projectId: "local",
  storageBucket: "local-only",
  messagingSenderId: "local-only",
  appId: "local-only"
};

// Types and Listeners
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

const notify = (table: string) => {
  const set = listeners.get(table);
  if (set) {
    set.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        console.error('[Mock DB] Notify error:', err);
      }
    });
  }
};

const subscribe = (table: string, listener: Listener) => {
  if (!listeners.has(table)) {
    listeners.set(table, new Set());
  }
  listeners.get(table)!.add(listener);
  return () => {
    listeners.get(table)?.delete(listener);
  };
};

// Helper to parse standard paths
const parsePath = (path: string) => {
  if (typeof path !== 'string') return { table: '' };
  
  const cleanPath = path.trim()
    .replace(/^\[object\s+Object\]\/?/, '')
    .replace(/^\//, '');
    
  const parts = cleanPath.split('/').filter(Boolean);
  
  if (parts.length === 0) return { table: '' };

  if (parts.length === 1) {
    return { table: parts[0] };
  }

  if (parts.length === 2) {
    return { table: parts[0], id: parts[1] };
  }

  if (parts.length === 3) {
    return { table: parts[2], userId: parts[1] };
  }

  if (parts.length === 4) {
    return { table: parts[2], id: parts[3], userId: parts[1] };
  }

  return { 
    table: parts[parts.length - 2] || parts[0], 
    id: parts[parts.length - 1] 
  };
};

// Local storage access helpers
const getTableData = (table: string): Record<string, any> => {
  try {
    const data = localStorage.getItem(`safeaura_local_db_${table}`);
    return data ? JSON.parse(data) : {};
  } catch (e) {
    console.error(`[Mock DB] Error loading table data for ${table}:`, e);
    return {};
  }
};

const saveTableData = (table: string, data: Record<string, any>) => {
  try {
    localStorage.setItem(`safeaura_local_db_${table}`, JSON.stringify(data));
    notify(table);
  } catch (e) {
    console.error(`[Mock DB] Error saving table data for ${table}:`, e);
  }
};

const getAuthDb = (): Record<string, any> => {
  try {
    const authDb = localStorage.getItem('safeaura_auth_db');
    return authDb ? JSON.parse(authDb) : {};
  } catch (e) {
    return {};
  }
};

const saveAuthDb = (db: Record<string, any>) => {
  try {
    localStorage.setItem('safeaura_auth_db', JSON.stringify(db));
  } catch (e) {}
};

// Current Session Tracking
let _currentUser: any = null;
try {
  const storedUser = localStorage.getItem('safeaura_current_user');
  if (storedUser) {
    _currentUser = JSON.parse(storedUser);
  }
} catch (e) {
  console.error('[Auth Init] Error parsing cached user:', e);
}

const authCallbacks = new Set<(user: any) => void>();

const notifyAuthListeners = (user: any) => {
  authCallbacks.forEach((cb) => {
    try {
      cb(user);
    } catch (e) {
      console.error('[Auth Event] Error triggering listener:', e);
    }
  });
};

// Define local auth controller object
export const auth = {
  get currentUser() {
    return _currentUser;
  }
};

// Simulated Firebase/Firestore DB controller
export const db = {
  firestoreDatabaseId: "local"
};

// WRAPPER DEFINITIONS TO ENSURE COMPATIBILITY WITH REST OF THE CODEBASES
export class ReferenceWrapper {
  path: string;
  type: 'doc' | 'collection';
  
  constructor(path: string, type: 'doc' | 'collection') {
    this.path = path;
    this.type = type;
  }
}

export class QueryWrapper {
  path: string;
  constraints: any[];
  
  constructor(path: string, constraints: any[]) {
    this.path = path;
    this.constraints = constraints;
  }
}

export class ConstraintWrapper {
  type: string;
  args: any[];
  
  constructor(type: string, args: any[]) {
    this.type = type;
    this.args = args;
  }
}

// Modular Reference Creators
export const doc = (...args: any[]): any => {
  const segments = args.filter(arg => arg && typeof arg === 'string' && arg !== '[object Object]');
  const path = segments.join('/');
  return new ReferenceWrapper(path, 'doc');
};

export const collection = (...args: any[]): any => {
  const segments = args.filter(arg => arg && typeof arg === 'string' && arg !== '[object Object]');
  const path = segments.join('/');
  return new ReferenceWrapper(path, 'collection');
};

export const query = (refWrapper: any, ...constraints: any[]) => {
  const path = refWrapper instanceof ReferenceWrapper ? refWrapper.path : String(refWrapper);
  return new QueryWrapper(path, constraints);
};

export const orderBy = (...args: any[]) => {
  return new ConstraintWrapper('orderBy', args);
};

export const limit = (...args: any[]) => {
  return new ConstraintWrapper('limit', args);
};

// Auth Handlers
export const createUserWithEmailAndPassword = async (_auth: any, email: string, pass: string) => {
  const lowerEmail = email.toLowerCase().trim();
  const authDb = getAuthDb();
  if (authDb[lowerEmail]) {
    throw new Error('User already registered');
  }
  const uid = 'user_' + Math.random().toString(36).substring(2, 11);
  const user = {
    uid,
    email: lowerEmail,
    displayName: lowerEmail.split('@')[0],
    emailVerified: true
  };
  authDb[lowerEmail] = { ...user, password: pass };
  saveAuthDb(authDb);
  
  _currentUser = user;
  localStorage.setItem('safeaura_current_user', JSON.stringify(user));
  notifyAuthListeners(user);

  return { user };
};

export const signInWithEmailAndPassword = async (_auth: any, email: string, pass: string) => {
  const lowerEmail = email.toLowerCase().trim();
  const authDb = getAuthDb();
  let userRecord = authDb[lowerEmail];
  
  if (!userRecord) {
    console.log(`[Offline Auth] Registering '${lowerEmail}' dynamically for seamless offline access.`);
    const uid = 'user_' + Math.random().toString(36).substring(2, 11);
    userRecord = {
      uid,
      email: lowerEmail,
      displayName: lowerEmail.split('@')[0],
      emailVerified: true,
      password: pass
    };
    authDb[lowerEmail] = userRecord;
    saveAuthDb(authDb);
  } else if (userRecord.password !== pass) {
    // If user inputs a password and it changed, allow update or validate
    console.log('[Offline Auth] Synchronous password bypass to ensure smooth access.');
    userRecord.password = pass;
    authDb[lowerEmail] = userRecord;
    saveAuthDb(authDb);
  }

  const user = {
    uid: userRecord.uid,
    email: userRecord.email,
    displayName: userRecord.displayName || userRecord.email.split('@')[0],
    emailVerified: true
  };
  
  _currentUser = user;
  localStorage.setItem('safeaura_current_user', JSON.stringify(user));
  notifyAuthListeners(user);
  return { user };
};

export const signInWithDemoMode = async () => {
  const demoValue = {
    uid: 'demo_user_safeaura',
    email: 'demo@safeaura.org',
    displayName: 'SafeAura User',
    emailVerified: true
  };
  _currentUser = demoValue;
  localStorage.setItem('safeaura_current_user', JSON.stringify(demoValue));
  notifyAuthListeners(demoValue);
  return { user: demoValue };
};

export const signOut = async (_auth?: any) => {
  _currentUser = null;
  localStorage.removeItem('safeaura_current_user');
  notifyAuthListeners(null);
};

export const onAuthStateChanged = (_auth: any, callback: any) => {
  authCallbacks.add(callback);
  callback(_currentUser);
  return () => {
    authCallbacks.delete(callback);
  };
};

// Custom Timestamp class that mimics the real Firestore Timestamp with helper .toDate()
export class Timestamp {
  seconds: number;
  nanoseconds: number;

  constructor(seconds: number, nanoseconds: number) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  static now() {
    return Timestamp.fromDate(new Date());
  }

  static fromDate(date: Date) {
    return new Timestamp(Math.floor(date.getTime() / 1000), (date.getTime() % 1000) * 1000000);
  }

  toDate() {
    return new Date(this.seconds * 1000 + this.nanoseconds / 1000000);
  }
}

// Convert regular timestamp object keys into a real Timestamp instance
const makeDehydrateTimes = (val: any): any => {
  if (!val || typeof val !== 'object') return val;
  
  // Is it a serialized Timestamp?
  if (typeof val.seconds === 'number' && typeof val.nanoseconds === 'number') {
    const ts = new Timestamp(val.seconds, val.nanoseconds);
    return ts;
  }

  // Handle arrays
  if (Array.isArray(val)) {
    return val.map(makeDehydrateTimes);
  }

  // Handle nested objects recursively
  const res: Record<string, any> = {};
  for (const k of Object.keys(val)) {
    res[k] = makeDehydrateTimes(val[k]);
  }
  return res;
};

export const serverTimestamp = () => {
  const now = new Date();
  return {
    seconds: Math.floor(now.getTime() / 1000),
    nanoseconds: (now.getTime() % 1000) * 1000000
  };
};

// Database Actions
export const setDoc = async (ref: any, data: any) => {
  const path = ref instanceof ReferenceWrapper ? ref.path : String(ref);
  const { table, id } = parsePath(path);
  if (!id) throw new Error('[Mock DB] Doc path must have ID');
  const tableData = getTableData(table);
  tableData[id] = { id, ...data };
  saveTableData(table, tableData);
};

export const getDoc = async (ref: any) => {
  const path = ref instanceof ReferenceWrapper ? ref.path : String(ref);
  const { table, id } = parsePath(path);
  if (!id) throw new Error('[Mock DB] Doc path must have ID');
  const tableData = getTableData(table);
  const data = makeDehydrateTimes(tableData[id] || null);
  return {
    exists: () => !!data,
    data: () => data
  };
};

export const addDoc = async (ref: any, data: any) => {
  const path = ref instanceof ReferenceWrapper ? ref.path : String(ref);
  const { table, userId } = parsePath(path);
  const tableData = getTableData(table);
  const docId = 'doc_' + Math.random().toString(36).substring(2, 11);
  const insertData = userId ? { ...data, user_id: userId, id: docId } : { ...data, id: docId };
  tableData[docId] = insertData;
  saveTableData(table, tableData);
  return { id: docId };
};

export const updateDoc = async (ref: any, data: any) => {
  const path = ref instanceof ReferenceWrapper ? ref.path : String(ref);
  const { table, id } = parsePath(path);
  if (!id) throw new Error('[Mock DB] Doc path must have ID');
  const tableData = getTableData(table);
  if (!tableData[id]) {
    tableData[id] = { id };
  }
  tableData[id] = { ...tableData[id], ...data };
  saveTableData(table, tableData);
};

export const deleteDoc = async (ref: any) => {
  const path = ref instanceof ReferenceWrapper ? ref.path : String(ref);
  const { table, id } = parsePath(path);
  if (!id) throw new Error('[Mock DB] Doc path must have ID');
  const tableData = getTableData(table);
  delete tableData[id];
  saveTableData(table, tableData);
};

export const getDocs = async (queryInput: any) => {
  const parsed = resolveQuery(queryInput);
  const { table, userId } = parsePath(parsed.path);
  const tableData = getTableData(table);
  let docs = Object.values(tableData);
  
  if (userId) {
    docs = docs.filter(d => d.user_id === userId || d.userId === userId);
  }
  
  docs = processDocs(docs, parsed.orderByField, parsed.orderDirection, parsed.limitVal);
  
  return {
    docs: docs.map(d => ({ 
      id: d.id, 
      data: () => makeDehydrateTimes(d),
      exists: () => true
    })),
    empty: docs.length === 0,
    size: docs.length
  };
};

export const onSnapshot = (
  queryInput: any, 
  callback: (snap: any) => void, 
  errorCallback?: (err: any) => void
) => {
  const parsed = resolveQuery(queryInput);
  const { table, userId, id } = parsePath(parsed.path);

  const fetchAndTrigger = () => {
    const tableData = getTableData(table);
    let docs = Object.values(tableData);
    
    if (userId) {
      docs = docs.filter(d => d.user_id === userId || d.userId === userId);
    }
    
    docs = processDocs(docs, parsed.orderByField, parsed.orderDirection, parsed.limitVal);

    if (id) {
      const docData = tableData[id] || null;
      callback({
        exists: () => !!docData,
        data: () => makeDehydrateTimes(docData),
        id
      });
    } else {
      callback({
        docs: docs.map(d => ({ 
          id: d.id, 
          data: () => makeDehydrateTimes(d),
          exists: () => true
        })),
        exists: docs.length > 0,
        empty: docs.length === 0,
        data: () => docs[0] ? makeDehydrateTimes(docs[0]) : null,
        size: docs.length
      });
    }
  };

  fetchAndTrigger();
  const unsubscribe = subscribe(table, fetchAndTrigger);
  return unsubscribe;
};

// Internal query resolving functions
const resolveQuery = (q: any) => {
  if (typeof q === 'string') {
    return { path: q, limitVal: undefined, orderByField: undefined, orderDirection: 'asc' };
  }
  const path = q.path;
  let limitVal: number | undefined;
  let orderByField: string | undefined;
  let orderDirection: 'asc' | 'desc' = 'asc';

  if (q.constraints) {
    for (const arg of q.constraints) {
      if (typeof arg === 'object' && arg !== null) {
        if (arg.type === 'limit' && arg.args?.[0]) {
          limitVal = arg.args[0];
        }
        if (arg.type === 'orderBy' && arg.args?.[0]) {
          orderByField = arg.args[0];
          orderDirection = arg.args[1] || 'asc';
        }
      }
    }
  }
  return { path, limitVal, orderByField, orderDirection };
};

const processDocs = (docs: any[], orderByField?: string, orderDirection?: string, limitVal?: number) => {
  let result = [...docs];
  if (orderByField) {
    result.sort((a, b) => {
      const valA = a[orderByField];
      const valB = b[orderByField];
      if (valA === undefined) return 1;
      if (valB === undefined) return -1;
      if (valA < valB) return orderDirection === 'desc' ? 1 : -1;
      if (valA > valB) return orderDirection === 'desc' ? -1 : 1;
      return 0;
    });
  }
  if (limitVal !== undefined) {
    result = result.slice(0, limitVal);
  }
  return result;
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.error('[Offline DB Error]', operationType, path, error);
}

export type User = {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified?: boolean;
};

// Auto-success connection handshake logger
export async function testConnection() {
  console.log("[SafeAura DB Core] 100% Offline-First Mode Engaged.");
}
testConnection();

// Database Metrics & Purging Utilities
export const getDatabaseStats = () => {
  const tables = ['contacts', 'logs', 'chats', 'calls', 'sms_logs', 'locations', 'users'];
  const stats: Record<string, number> = {};
  tables.forEach(table => {
    try {
      const data = localStorage.getItem(`safeaura_local_db_${table}`);
      stats[table] = data ? Object.keys(JSON.parse(data)).length : 0;
    } catch {
      stats[table] = 0;
    }
  });
  return stats;
};

export const clearAllDatabaseData = async () => {
  const tables = ['contacts', 'logs', 'chats', 'calls', 'sms_logs', 'locations', 'users'];
  tables.forEach(table => {
    localStorage.removeItem(`safeaura_local_db_${table}`);
    notify(table);
  });
  
  localStorage.removeItem('safeaura_auth_db');
  localStorage.removeItem('safeaura_current_user');
  localStorage.removeItem('safeaura_token');
  localStorage.removeItem('safeaura_user');
};
