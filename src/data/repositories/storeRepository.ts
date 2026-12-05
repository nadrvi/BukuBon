import { db } from '../db';
import { Store } from '../models';

export interface IStoreRepository {
  getStore(): Promise<Store | null>;
  saveStore(store: Store): Promise<void>;
  updateStore(partial: Partial<Store>): Promise<void>;
}

export class StoreRepository implements IStoreRepository {
  async getStore(): Promise<Store | null> {
    const stores = await db.stores.toArray();
    return stores.length > 0 ? stores[0] : null;
  }

  async saveStore(store: Store): Promise<void> {
    await db.stores.put(store);
  }

  async updateStore(partial: Partial<Store>): Promise<void> {
    const current = await this.getStore();
    if (current) {
      await db.stores.update(current.id, partial);
    }
  }
}

export const storeRepository = new StoreRepository();
