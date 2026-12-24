"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import { linkError } from "@/lib/library/link";
import { RESOURCE_TYPE_LABELS, type ResourceType } from "@/lib/library/resource-types";
import type { Resource } from "@/lib/library/resources";
import { CELL_FIELD, SelectCell } from "./cells";
import { count, ListScreen } from "./ListScreen";
import { ResourceRow, TYPE_OPTIONS } from "./ResourceRow";

export function ResourceList({ initialResources }: { initialResources: Resource[] }) {
  const [resources, setResources] = useState(initialResources);
  const listRef = useRef<HTMLElement>(null);

  return (
    <ListScreen
      title="Resources"
      status={count(resources.length, "link", "links")}
      label="Lista de resources"
      emptyText="Todavía no hay links. Añade el primero."
      listRef={listRef}
      rows={resources.map((resource) => (
        <ResourceRow
          key={resource.id}
          resource={resource}
          onDeleted={() => {
            setResources((prev) => prev.filter((r) => r.id !== resource.id));
            listRef.current?.focus({ preventScroll: true });
          }}
        />
      ))}
      addRow={<AddResource onAdded={(resource) => setResources((prev) => [...prev, resource])} />}
    />
  );
}

function AddResource({ onAdded }: { onAdded: (resource: Resource) => void }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  // Starts empty, so nothing is saved with a type nobody chose.
  const [type, setType] = useState<ResourceType | "">("");
  const [badLink, setBadLink] = useState<string | null>(null);
  const [blankType, setBlankType] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLSelectElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setError(null);
    const wrongLink = linkError(link);
    const noType = type === "";
    if (wrongLink || noType) {
      setBadLink(wrongLink);
      setBlankType(noType);
      (wrongLink ? linkRef : typeRef).current?.focus();
      return;
    }
    const failed = "Error al añadir el link";
    setSending(true);
    try {
      const res = await fetch("/api/library/resources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ link, type }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setError(body?.error ?? failed);
        return;
      }
      onAdded(body);
      router.refresh();
      setLink("");
      setType("");
      linkRef.current?.focus();
    } catch {
      setError(failed);
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label="Añadir a resources"
      className="border-b border-muted"
    >
      <div className="flex flex-col sm:flex-row sm:items-center">
        <div className="flex min-w-0 pl-11 sm:flex-3">
          {/* No maxLength: it would cut a pasted link without a word. */}
          <input
            ref={linkRef}
            type="url"
            value={link}
            // Fixed while sending: a success empties the fields.
            readOnly={sending}
            placeholder="Link"
            aria-label="Link nuevo"
            aria-required
            aria-invalid={badLink !== null}
            aria-describedby={badLink ? "resource-link-error" : undefined}
            onChange={(e) => {
              setLink(e.target.value);
              setBadLink(null);
            }}
            className={CELL_FIELD}
          />
        </div>
        <div className="flex min-w-0 items-center gap-2 py-1 pl-11 sm:flex-2 sm:pl-0">
          <SelectCell
            ref={typeRef}
            aria-label="Tipo del link nuevo"
            aria-required
            aria-invalid={blankType}
            aria-describedby={blankType ? "resource-tipo-error" : undefined}
            disabled={sending}
            value={type}
            onChange={(e) => {
              setType(e.target.value as ResourceType | "");
              setBlankType(false);
            }}
            text={type === "" ? "Tipo" : RESOURCE_TYPE_LABELS[type]}
            textClass={`px-2 ${type === "" ? "text-muted-foreground" : ""}`}
            options={[{ value: "", label: "Tipo" }, ...TYPE_OPTIONS]}
            className="min-w-0 flex-1"
          />
          <button type="submit" disabled={sending} className={`${SECONDARY_BUTTON} shrink-0`}>
            Añadir
          </button>
        </div>
      </div>
      {badLink && (
        <p
          id="resource-link-error"
          role="alert"
          className="px-2 pb-2 pl-[52px] text-sm text-status-red"
        >
          {badLink}
        </p>
      )}
      {blankType && (
        <p
          id="resource-tipo-error"
          role="alert"
          className="px-2 pb-2 pl-[52px] text-sm text-status-red"
        >
          Elige un tipo
        </p>
      )}
      {error && (
        <p role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {error}
        </p>
      )}
    </form>
  );
}
