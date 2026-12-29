import type {
  AeroPhotoAnalysisResponse,
  DynoSheetScanResponse,
  InboxResponse,
  PaddockCar,
  PaddockEvent,
  PaddockFileEntry,
  SmartIngestResponse,
} from './paddockTypes';

const BASE = './api/paddock';

async function jsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j?.detail) detail = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

function sendJson(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export const paddockApi = {
  health: () => fetch(`${BASE}/health`).then((r) => jsonOrThrow<{ ok: boolean; event_dir: string }>(r)),
  getEvent: () => fetch(`${BASE}/event`).then((r) => jsonOrThrow<PaddockEvent>(r)),
  putEvent: (patch: Partial<PaddockEvent>) =>
    fetch(`${BASE}/event`, sendJson('PUT', patch)).then((r) => jsonOrThrow<PaddockEvent>(r)),
  listCars: () => fetch(`${BASE}/cars`).then((r) => jsonOrThrow<PaddockCar[]>(r)),
  createCar: (body: Partial<PaddockCar>) =>
    fetch(`${BASE}/cars`, sendJson('POST', body)).then((r) => jsonOrThrow<PaddockCar>(r)),
  updateCar: (id: string, patch: Partial<PaddockCar>) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}`, sendJson('PUT', patch)).then((r) => jsonOrThrow<PaddockCar>(r)),
  deleteCar: (id: string) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}`, { method: 'DELETE' }).then((r) => jsonOrThrow<{ ok: boolean }>(r)),
  uploadCarFiles: (id: string, files: File[], source = 'drag-drop') => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f, f.name));
    fd.append('source', source);
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/files`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<{ car: PaddockCar }>(r)
    );
  },
  removeCarFile: (id: string, name: string) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`, { method: 'DELETE' }).then((r) =>
      jsonOrThrow<PaddockCar>(r)
    ),
  fetchCarFile: async (id: string, name: string): Promise<File> => {
    const res = await fetch(`${BASE}/cars/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`);
    if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`);
    const blob = await res.blob();
    return new File([blob], name, { type: blob.type || 'application/octet-stream' });
  },
  uploadPhotos: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f, f.name));
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/photos`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<PaddockCar>(r)
    );
  },
  photoUrl: (id: string, name: string) =>
    `${BASE}/cars/${encodeURIComponent(id)}/photos/${encodeURIComponent(name)}`,
  scanDynoSheet: (id: string) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}/dyno-sheet-scan`, { method: 'POST' }).then((r) =>
      jsonOrThrow<DynoSheetScanResponse>(r)
    ),
  smartIngest: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f, f.name));
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/smart-ingest`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<SmartIngestResponse>(r)
    );
  },
  uploadCarPhotos: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f, f.name));
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/car-photos`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<PaddockCar>(r)
    );
  },
  carPhotoUrl: (id: string, name: string) =>
    `${BASE}/cars/${encodeURIComponent(id)}/car-photos/${encodeURIComponent(name)}`,
  removeCarPhoto: (id: string, name: string) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}/car-photos/${encodeURIComponent(name)}`, { method: 'DELETE' }).then((r) =>
      jsonOrThrow<PaddockCar>(r)
    ),
  analyzeCarAeroPhoto: (id: string, files?: File[]) => {
    const fd = new FormData();
    (files || []).forEach((f) => fd.append('files', f, f.name));
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/aero-photo`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<AeroPhotoAnalysisResponse>(r)
    );
  },
  uploadSheet: (id: string, pdfBytes: Uint8Array, filename: string) => {
    const fd = new FormData();
    fd.append('file', new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }), filename);
    return fetch(`${BASE}/cars/${encodeURIComponent(id)}/sheet`, { method: 'POST', body: fd }).then((r) =>
      jsonOrThrow<PaddockCar>(r)
    );
  },
  sheetUrl: (id: string) => `${BASE}/cars/${encodeURIComponent(id)}/sheet`,
  writeOutbox: (id: string, subject: string, bodyMd: string) =>
    fetch(`${BASE}/cars/${encodeURIComponent(id)}/outbox`, sendJson('POST', { subject, body_md: bodyMd })).then((r) =>
      jsonOrThrow<{ to: string }>(r)
    ),
  inbox: (includeUsb = false) =>
    fetch(`${BASE}/inbox?include_usb=${includeUsb ? 'true' : 'false'}`).then((r) => jsonOrThrow<InboxResponse>(r)),
  assign: (keys: string[], carId: string) =>
    fetch(`${BASE}/inbox/assign`, sendJson('POST', { keys, car_id: carId })).then((r) =>
      jsonOrThrow<{ car: PaddockCar; added: PaddockFileEntry[] }>(r)
    ),
  dismiss: (keys: string[]) =>
    fetch(`${BASE}/inbox/dismiss`, sendJson('POST', { keys })).then((r) => jsonOrThrow<{ ok: boolean }>(r)),
  backup: (dest?: string) =>
    fetch(`${BASE}/backup`, sendJson('POST', { dest })).then((r) => jsonOrThrow<{ path: string; bytes: number }>(r)),
  netinfo: () => fetch(`${BASE}/netinfo`).then((r) => jsonOrThrow<{ ips: string[]; drop_urls: string[] }>(r)),
  exportCsvUrl: () => `${BASE}/export.csv`,
};
