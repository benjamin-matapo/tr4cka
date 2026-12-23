import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from "firebase/firestore"
import { db } from "./config"
import { store } from "@/store"
import { setGroups, setGroupsLoaded, setError } from "@/store/slices/taskSlice"
import type { Group } from "@/types"

export const subscribeToUserGroups = (uid: string): Unsubscribe => {
  const groupsQuery = query(collection(db, "groups"), where("userId", "==", uid))
  return onSnapshot(
    groupsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache) return
      const groups: Group[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data()
        return {
          id: docSnap.id,
          name: data.name,
          color: data.color,
          active: data.active !== false,
          userId: data.userId,
        }
      })
      store.dispatch(setGroups(groups))
      store.dispatch(setGroupsLoaded())
      if (groups.length === 0) {
        const seeds: Group[] = [
          { id: "1", name: "Health", color: "bg-green-500", active: true, userId: uid },
          { id: "2", name: "Work", color: "bg-blue-500", active: true, userId: uid },
          { id: "3", name: "Personal", color: "bg-purple-500", active: true, userId: uid },
        ]
        void Promise.all(seeds.map((group) => createGroup(group))).catch((error) =>
          store.dispatch(setError(`Could not seed groups: ${error.message}`)),
        )
      }
      // The first server snapshot controls loading, even for an empty collection.
    },
    (error) => store.dispatch(setError(`Could not load groups: ${error.message}`)),
  )
}

export const createGroup = async (group: Group): Promise<void> => {
  await setDoc(doc(db, "groups", group.id), {
    name: group.name,
    color: group.color,
    active: group.active,
    userId: group.userId,
  })
}

export const updateGroup = async (group: Group): Promise<void> => {
  await updateDoc(doc(db, "groups", group.id), {
    name: group.name,
    color: group.color,
    active: group.active,
    userId: group.userId,
  })
}
