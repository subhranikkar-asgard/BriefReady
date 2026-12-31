import { type Agreement, extendsRecord, makeKey } from "./agreement";
async function transaction<T>(
  store: "papers" | "identity",
  run: (s: IDBObjectStore, finish: (value: T) => void) => void,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("briefready-signoffs", 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("papers");
      open.result.createObjectStore("identity");
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
      run(tx.objectStore(store), (value) => {
        result = value;
      });
    });
  } finally {
    db.close();
  }
}
export function records() {
  return transaction<Agreement[]>("papers", (s, finish) => {
    const q = s.getAll();
    q.onsuccess = () =>
      finish(
        q.result.sort((a: Agreement, b: Agreement) =>
          b.entries.at(-1)!.at.localeCompare(a.entries.at(-1)!.at),
        ),
      );
  });
}
export async function saveRecord(a: Agreement) {
  const saved = await transaction<boolean>("papers", (s, finish) => {
    const q = s.get(a.header.id);
    q.onsuccess = () => {
      if (q.result && !extendsRecord(q.result, a)) return finish(false);
      s.put(a, a.header.id);
      finish(true);
    };
  });
  if (!saved)
    throw Error(
      "A newer or different version is saved here. Reopen Agreements and compare the latest files with the other party.",
    );
}
export function removeRecord(a: Agreement) {
  return transaction<boolean>("papers", (s, finish) => {
    const q = s.get(a.header.id);
    q.onsuccess = () => {
      if (q.result && !extendsRecord(q.result, a)) return finish(false);
      s.delete(a.header.id);
      finish(true);
    };
  });
}
export async function identity() {
  const key = await makeKey();
  return transaction<CryptoKeyPair>("identity", (s, finish) => {
    const q = s.get("device");
    q.onsuccess = () => {
      if (!q.result) s.add(key, "device");
      finish(q.result ?? key);
    };
  });
}
