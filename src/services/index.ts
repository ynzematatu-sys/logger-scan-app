// App-wide singletons. Swap implementations here (e.g. ApiRepository, SenseAnywhereSource).
import { DexieRepository } from '../data/dexieRepository';
import { MockStatusSource } from '../status/mockStatusSource';
import { ScanService } from './scanService';
import { MockSyncTarget } from '../sync/mockSyncTarget';
import { SyncService } from '../sync/syncService';

export const repo = new DexieRepository();
export const statusSource = new MockStatusSource();
export const scanService = new ScanService(repo);
export const syncTarget = new MockSyncTarget();
export const syncService = new SyncService(repo, syncTarget);

const TECH_KEY = 'technician-name';
export const getTechnician = () => localStorage.getItem(TECH_KEY) ?? '';
export const setTechnician = (name: string) => localStorage.setItem(TECH_KEY, name.trim());
