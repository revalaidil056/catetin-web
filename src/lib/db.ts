import Dexie, { type Table } from 'dexie'
import type { Meeting } from '../types'

export interface MediaBlobRow {
  id: string
  blob: Blob
  type: string
  name: string
  createdAt: number
}

export class CatetinDB extends Dexie {
  meetings!: Table<Meeting, string>
  mediaBlobs!: Table<MediaBlobRow, string>

  constructor() {
    super('catetin-db')
    this.version(1).stores({
      meetings: 'id, createdAt, title',
      mediaBlobs: 'id, createdAt'
    })
    this.version(2).stores({
      meetings: 'id, createdAt, title',
      mediaBlobs: 'id, createdAt'
    })
  }
}

export const db = new CatetinDB()

export async function clearAllLocalData() {
  await db.meetings.clear()
  await db.mediaBlobs.clear()
}
