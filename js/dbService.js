import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { db } from "./firebase.js";

const LEGACY_STORAGE_KEY = "springfield_tasks_v1";

function getTasksCollection(uid) {
  return collection(db, "users", uid, "tasks");
}

/**
 * Checks if Firestore is empty for this user. If so, migrates tasks from
 * localStorage (if present) and clears the legacy key after commit, or seeds
 * defaultTasks if no legacy data exists.
 * @param {string} uid
 * @param {Array<Object>} defaultTasks
 */
export async function migrateOrSeedTasks(uid, defaultTasks) {
  const tasksCol = getTasksCollection(uid);
  const snapshot = await getDocs(tasksCol);

  if (!snapshot.empty) {
    return;
  }

  let tasksToImport = null;
  let hasLegacyData = false;

  try {
    const saved = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        tasksToImport = parsed;
        hasLegacyData = true;
      }
    }
  } catch (e) {
    // Ignore localStorage read/parse errors
  }

  if (!tasksToImport) {
    tasksToImport = defaultTasks;
  }

  const batch = writeBatch(db);
  const baseTime = Date.now();

  tasksToImport.forEach((task, index) => {
    const docRef = doc(tasksCol);
    batch.set(docRef, {
      title: task.title || "",
      description: task.description || "",
      category: task.category || "Trabalho",
      due: task.due || "",
      priority: task.priority || "Média",
      status: task.status || "pendente",
      overdue: Boolean(task.overdue),
      createdAt: baseTime - index * 1000
    });
  });

  await batch.commit();

  if (hasLegacyData) {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (e) {
      // Ignore localStorage removal errors
    }
  }
}

/**
 * Subscribes to real-time updates of the user's tasks.
 * @param {string} uid
 * @param {(tasks: Array<Object>) => void} onUpdate
 * @param {(error: Error) => void} onError
 * @returns {() => void} Unsubscribe function
 */
export function subscribeToTasks(uid, onUpdate, onError) {
  const tasksQuery = query(getTasksCollection(uid), orderBy("createdAt", "desc"));
  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data()
      }));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Creates a new task document in Firestore.
 * @param {string} uid
 * @param {Object} taskData
 * @returns {Promise<string>} Created document ID
 */
export async function addTask(uid, taskData) {
  const docRef = await addDoc(getTasksCollection(uid), {
    ...taskData,
    createdAt: Date.now()
  });
  return docRef.id;
}

/**
 * Updates an existing task document in Firestore.
 * @param {string} uid
 * @param {string} taskId
 * @param {Object} updates
 */
export async function updateTask(uid, taskId, updates) {
  const taskRef = doc(db, "users", uid, "tasks", taskId);
  await updateDoc(taskRef, updates);
}

/**
 * Deletes a task document from Firestore.
 * @param {string} uid
 * @param {string} taskId
 */
export async function deleteTask(uid, taskId) {
  const taskRef = doc(db, "users", uid, "tasks", taskId);
  await deleteDoc(taskRef);
}
