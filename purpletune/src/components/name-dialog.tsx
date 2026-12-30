"use client";
import { useState } from "react";
import { Button, inputClass, Modal } from "./ui";

export function NameDialog({ title, action, initial = "", onSave, onClose }: { title: string; action: string; initial?: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  return (
    <Modal title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onSave(name.trim()); onClose(); } }}>
        <input autoFocus value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-label="Nama playlist" placeholder="Nama playlist" className={inputClass} />
        <Button type="submit" variant="primary" className="w-full" disabled={!name.trim()}>{action}</Button>
      </form>
    </Modal>
  );
}
