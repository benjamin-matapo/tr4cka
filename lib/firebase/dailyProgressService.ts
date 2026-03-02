import {
  collection,
  doc,
  setDoc,
  query,
  where,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { db } from './config';

export interface DailyProgress {
  id: string;
  userId: string;
  date: string; // "YYYY-MM-DD"
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  timestamp: Timestamp;
}

/**
 * Saves or updates the daily progress snapshot for a specific date.
 * Uses date as part of the document ID to ensure one doc per user per day.
 */
export const saveDailyProgress = async (
  userId: string,
  date: string, // "YYYY-MM-DD"
  totalTasks: number,
  completedTasks: number
): Promise<void> => {
  const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const docId = `${userId}_${date}`; // Composite key: ensures uniqueness per user per day
  const docRef = doc(db, 'dailyProgress', docId);

  await setDoc(docRef, {
    userId,
    date,
    totalTasks,
    completedTasks,
    completionRate,
    timestamp: Timestamp.now(),
  });
};

/**
 * Fetches all daily progress records for a user within a date range.
 * Used to populate the calendar with historical data.
 */
export const fetchDailyProgressRange = async (
  userId: string,
  startDate: string, // "YYYY-MM-DD"
  endDate: string    // "YYYY-MM-DD"
): Promise<DailyProgress[]> => {
  const progressQuery = query(
    collection(db, 'dailyProgress'),
    where('userId', '==', userId),
    where('date', '>=', startDate),
    where('date', '<=', endDate)
  );

  const snapshot = await getDocs(progressQuery);
  return snapshot.docs.map((doc: any) => ({
    id: doc.id,
    ...(doc.data() as Omit<DailyProgress, 'id'>),
  }));
};
