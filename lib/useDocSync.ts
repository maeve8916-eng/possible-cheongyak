"use client";

import { useEffect, useMemo, useState } from "react";
import { useProfile } from "./profileStore";
import { DOCS, docState, type DocDef, type DocState } from "./documents";
import { TEST_DOCS } from "./testPersona";
import type { DocId, DocValues } from "./types";

/** 진행 중인 서류 불러오기 상태를 계산하고, 끝난 서류 값을 프로필에 채워요. */
export function useDocSync(): { rows: { def: DocDef; state: DocState }[]; done: number } {
  const { profile, update } = useProfile();
  const job = profile.docJob;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!job) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [job]);

  const rows = useMemo(
    () => (job ? DOCS.filter((d) => job.selected.includes(d.id)).map((d) => ({ def: d, state: docState(d, job, now) })) : []),
    [job, now],
  );

  const doneIds = rows.filter((r) => r.state === "done").map((r) => r.def.id).join(",");
  useEffect(() => {
    if (!doneIds) return;
    const ids = doneIds.split(",") as DocId[];
    update((p) => {
      const docs: DocValues = { ...p.docs };
      let changed = false;
      for (const id of ids) {
        if (!docs[id]) {
          (docs as Record<DocId, unknown>)[id] = TEST_DOCS[id];
          changed = true;
        }
      }
      return changed ? { ...p, docs } : p;
    });
  }, [doneIds, update]);

  return { rows, done: rows.filter((r) => r.state === "done").length };
}
