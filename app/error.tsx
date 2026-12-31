"use client";
export default function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <main className="workspace">
      <section className="card box">
        <h1>Workspace interrupted</h1>
        <p>
          Try reopening the workspace. Your saved projects remain in this
          browser. Check Projects for the latest saved revision.
        </p>
        <button className="primary" onClick={reset}>
          Reopen workspace
        </button>
      </section>
    </main>
  );
}
