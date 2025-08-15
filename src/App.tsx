import { useEffect, useMemo, useRef, useState } from 'react';

/* =========================
   THEME TOKENS (CSS vars)
   =========================
   Kamu bisa ubah warnanya di src/index.css (lihat snippet di bawah).

*/

const DEFAULT_ADM4 = '36.03.28.1002';
const buildUrl = (adm4: string) =>
  `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(
    adm4
  )}`;

/* =========================
   JSON Types (hindari any)
   ========================= */
type JSONPrimitive = string | number | boolean | null;
type JSONValue = JSONPrimitive | JSONObject | JSONArray;
type JSONObject = { [key: string]: JSONValue };
type JSONArray = JSONValue[];

/* =========================
   COMPONENT
   ========================= */
export default function App() {
  const [adm4, setAdm4] = useState<string>(DEFAULT_ADM4);
  const [data, setData] = useState<JSONValue | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);
  const url = useMemo(() => buildUrl(adm4), [adm4]);

  // Raw JSON panel state
  const [showRaw, setShowRaw] = useState(false);
  const [jsonFont, setJsonFont] = useState(11);
  const rawRef = useRef<HTMLDivElement>(null);
  const [rawHeight, setRawHeight] = useState<number>(0);

  useEffect(() => {
    if (rawRef.current) setRawHeight(showRaw ? rawRef.current.scrollHeight : 0);
  }, [showRaw, data, loading]);

  async function fetchData(signal?: AbortSignal) {
    try {
      setLoading(true);
      setErr(null);
      setData(null);
      const res = await fetch(url, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const json = (await res.json()) as JSONValue;
      setData(json);
    } catch (e: unknown) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      setErr(e instanceof Error ? e.message : 'Terjadi kesalahan saat fetch.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const ctrl = new AbortController();
    fetchData(ctrl.signal);
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Extracted data
  const meta = useMemo(() => extractMeta(data), [data]);
  const timeseries = useMemo(() => extractTimeseries(data), [data]);
  const current = timeseries[0]; // entry pertama sebagai "SAAT INI" (jika ada)

  // ambil ikon cuaca (image) dan waktu update dari item indeks 0
  const currentIconUrl = useMemo(
    () => findFirstItemField(data, 'image'),
    [data]
  );

  const updatedFromLocalDt = useMemo(
    () => findFirstItemField(data, 'local_datetime'),
    [data]
  );

  return (
    <main className='bg-[var(--bg)] text-[var(--fg)] select-text p-4 md:p-8 lg:p-12'>
      <div className='mx-auto w-full max-w-5xl p-6'>
        {/* Header */}
        <header className='mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
          <div>
            <h1 className='text-3xl font-extrabold tracking-tight'>
              Prakiraan Cuaca — BMKG
            </h1>
            <p className='text-sm text-[var(--muted)]'>
              React + TypeScript + Vite + Tailwind
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchData();
            }}
            className='flex w-full gap-2 sm:w-auto'
          >
            <select
              value={adm4}
              onChange={(e) => setAdm4(e.target.value)}
              className='flex-1 sm:w-[260px] rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm shadow-sm outline-none ring-0 focus:border-[var(--accent)]'
            >
              <option value='32.75.04.1001'>
                Bekasi Selatan — 32.75.04.1001
              </option>
              <option value='31.73.05.1001'>
                Jakarta Barat — 31.73.05.1001
              </option>
              <option value='31.74.08.1001'>Pancoran — 31.74.08.1001</option>
              <option value='36.03.28.1002'>Tangerang — 36.03.28.1002</option>
            </select>
            <button
              type='submit'
              disabled={loading}
              className='rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-amber-800 shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60'
            >
              {loading ? 'Memuat...' : 'Refresh'}
            </button>
          </form>
        </header>
        {/* Hero "SAAT INI" */}
        <section className='mb-6 rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[var(--card)] to-[var(--card-2)] p-6 shadow-sm'>
          <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
            {/* Kiri: Ikon + Ringkasan saat ini */}
            <div className='flex items-center gap-4'>
              {/* Ikon cuaca dari API */}
              <div className='grid h-16 w-16 place-items-center rounded-2xl bg-[var(--card-3)]'>
                {currentIconUrl ? (
                  <img
                    src={currentIconUrl}
                    alt={current?.summary ?? 'Ikon cuaca'}
                    className='h-12 w-12 object-contain'
                  />
                ) : (
                  <span className='text-3xl'></span>
                )}
              </div>

              <div>
                <div className='flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted)]'>
                  SAAT INI
                  <span className='rounded-full bg-[var(--badge)] px-2 py-[2px] text-[10px] font-semibold text-[var(--badge-fg)]'>
                    {current?.summary ?? '—'}
                  </span>
                </div>

                <div className='mt-1 text-5xl font-extrabold'>
                  {current?.temp != null ? `${current.temp}°C` : '—'}
                </div>

                <div className='mt-1 text-sm text-[var(--muted)]'>
                  {meta.location
                    ? `di ${meta.location}`
                    : 'Lokasi tidak tersedia'}
                </div>

                {/* Diperbarui dari local_datetime index 0 (fallback ke meta.updatedAt) */}
                <div className='mt-1 text-xs text-[var(--muted)]'>
                  Diperbarui:{' '}
                  {formatDate(
                    (updatedFromLocalDt as string) || meta.updatedAt
                  ) || '—'}
                </div>
              </div>
            </div>

            {/* Kanan: Statistik singkat */}
            <div className='grid grid-cols-3 gap-4 text-sm'>
              <MiniStat label='Koordinat' value={meta.coords || '—'} />
              <MiniStat
                label='Kelembapan'
                value={current?.humidity != null ? `${current.humidity}%` : '—'}
              />
              <MiniStat label='Angin' value={current?.wind ?? '—'} />
            </div>
          </div>
        </section>

        {/* Info ringkas metadata */}
        <section className='mb-6 grid gap-3 sm:grid-cols-3'>
          <InfoCard label='Lokasi' value={meta.location || '–'} />
          <InfoCard label='Koordinat' value={meta.coords || '–'} />
          <InfoCard
            label='berlaku hingga'
            value={formatDate(meta.updatedAt) || '–'}
          />
        </section>

        {/* Error */}
        {err && (
          <div className='mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-red-300'>
            ❌ {err}
          </div>
        )}

        {/* Timeseries */}
        <section className='mb-8'>
          <h2 className='mb-3 text-lg font-semibold'>Ringkasan Timeseries</h2>

          {loading && <SkeletonGrid />}

          {!loading && timeseries.length === 0 && (
            <p className='text-sm text-[var(--muted)]'>
              Timeseries tidak terdeteksi pada respons.
            </p>
          )}

          {!loading && timeseries.length > 0 && (
            <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
              {timeseries.slice(0, 12).map((t, i) => (
                <div
                  key={i}
                  className='group rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'
                >
                  <div className='flex items-center justify-between'>
                    <div className='text-xs text-[var(--muted)]'>{t.time}</div>
                    <span className='rounded-full bg-[var(--badge)] px-2 py-0.5 text-[10px] font-semibold text-[var(--badge-fg)]'>
                      {t.summary ?? '—'}
                    </span>
                  </div>

                  <div className='mt-2 text-2xl font-bold tracking-tight'>
                    {t.temp != null ? `${t.temp}°C` : '—'}
                  </div>

                  <div className='mt-1 text-sm text-[var(--muted-2)]'>
                    {t.humidity != null && <span>RH {t.humidity}%</span>}
                    {t.humidity != null && t.wind && <span> · </span>}
                    {t.wind && <span>Angin {t.wind}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Raw JSON: expandable + font resize */}
        <section className='mb-10'>
          <div className='mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
            <button
              onClick={() => setShowRaw((s) => !s)}
              type='button'
              aria-expanded={showRaw}
              aria-controls='raw-json-panel'
              className='inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-medium shadow-sm hover:bg-[var(--card-2)]'
            >
              <Chevron
                className={`transition-transform ${showRaw ? 'rotate-90' : ''}`}
              />
              Raw JSON
              <span className='text-xs text-[var(--muted)]'>
                (klik untuk {showRaw ? 'sembunyikan' : 'tampilkan'})
              </span>
            </button>

            <div className='flex items-center gap-3'>
              <label className='text-xs text-[var(--muted)]'>Font JSON</label>
              <input
                type='range'
                min={10}
                max={18}
                value={jsonFont}
                onChange={(e) => setJsonFont(Number(e.target.value))}
                className='w-40 accent-[var(--accent)]'
              />
              <span className='w-8 text-right text-xs text-[var(--muted)]'>
                {jsonFont}px
              </span>
            </div>
          </div>

          <div
            id='raw-json-panel'
            style={{
              maxHeight: rawHeight,
              transition: 'max-height 300ms ease',
            }}
            className='overflow-hidden'
          >
            <div
              ref={rawRef}
              className='rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm'
            >
              {loading ? (
                <div className='animate-pulse space-y-2'>
                  <div className='h-4 w-1/3 rounded bg-[var(--skeleton)]' />
                  <div className='h-4 w-2/3 rounded bg-[var(--skeleton)]' />
                  <div className='h-4 w-1/2 rounded bg-[var(--skeleton)]' />
                  <div className='h-4 w-3/4 rounded bg-[var(--skeleton)]' />
                </div>
              ) : (
                <pre
                  className='overflow-auto leading-relaxed'
                  style={{ fontSize: `${jsonFont}px` }}
                >
                  {data ? JSON.stringify(data, null, 2) : 'Belum ada data.'}
                </pre>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

/* =======================
   KOMPONEN KECIL & HELPER
   ======================= */
function findFirstItemField(
  obj: JSONValue | null,
  key: string
): string | undefined {
  if (!obj) return undefined;

  // cari array berisi objek yang punya key tsb
  const stack: JSONValue[] = [obj];
  while (stack.length) {
    const cur = stack.pop()!;
    if (Array.isArray(cur)) {
      if (
        cur.length &&
        typeof cur[0] === 'object' &&
        cur[0] !== null &&
        key in (cur[0] as any)
      ) {
        const v = (cur[0] as any)[key];
        return typeof v === 'string'
          ? v
          : typeof v === 'number'
          ? String(v)
          : undefined;
      }
      for (const v of cur) stack.push(v as JSONValue);
    } else if (typeof cur === 'object' && cur !== null) {
      for (const v of Object.values(cur)) stack.push(v as JSONValue);
    }
  }

  return undefined;
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className='rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'>
      <div className='text-xs uppercase tracking-wide text-[var(--muted)]'>
        {label}
      </div>
      <div className='mt-1 font-semibold'>{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className='rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm shadow-sm'>
      <div className='text-[10px] uppercase tracking-wide text-[var(--muted)]'>
        {label}
      </div>
      <div className='mt-1 font-semibold'>{value}</div>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className='rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm'
        >
          <div className='animate-pulse space-y-3'>
            <div className='h-4 w-24 rounded bg-[var(--skeleton)]' />
            <div className='h-8 w-32 rounded bg-[var(--skeleton)]' />
            <div className='h-4 w-40 rounded bg-[var(--skeleton)]' />
          </div>
        </div>
      ))}
    </div>
  );
}

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`h-4 w-4 ${className}`}
      viewBox='0 0 20 20'
      fill='currentColor'
      aria-hidden='true'
    >
      <path
        fillRule='evenodd'
        d='M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z'
        clipRule='evenodd'
      />
    </svg>
  );
}

/* =======================
   DATA HELPERS
   ======================= */

function findFirstValueByKey(obj: JSONValue, key: string): unknown {
  const stack: JSONValue[] = [obj];
  while (stack.length) {
    const cur = stack.pop()!;
    if (Array.isArray(cur)) {
      for (const v of cur) stack.push(v as JSONValue);
    } else if (typeof cur === 'object' && cur !== null) {
      const rec = cur as Record<string, JSONValue>;
      if (key in rec) return rec[key];
      for (const v of Object.values(rec)) stack.push(v as JSONValue);
    }
  }
  return undefined;
}

function isObject(v: JSONValue): v is JSONObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isArray(v: JSONValue): v is JSONArray {
  return Array.isArray(v);
}

function extractMeta(data: JSONValue): {
  location?: string;
  coords?: string;
  updatedAt?: string;
} {
  if (!isObject(data)) return {};
  const lokasi = isObject(data.lokasi) ? data.lokasi : undefined;

  const location =
    (lokasi && typeof lokasi.kecamatan === 'string' && lokasi.kecamatan) ||
    (lokasi && typeof lokasi.kelurahan === 'string' && lokasi.kelurahan) ||
    (lokasi && typeof lokasi.nama === 'string' && lokasi.nama) ||
    (isObject((data as JSONObject).location) &&
      typeof (data as any).location?.name === 'string' &&
      (data as any).location.name) ||
    (isObject((data as JSONObject).area) &&
      typeof (data as any).area?.name === 'string' &&
      (data as any).area.name) ||
    (lokasi && typeof lokasi.adm4 === 'string' && lokasi.adm4) ||
    (typeof (data as any).adm4 === 'string' && (data as any).adm4) ||
    undefined;

  const lat =
    (lokasi && typeof lokasi.lat === 'number' ? lokasi.lat : undefined) ??
    (typeof (data as any).latitude === 'number'
      ? (data as any).latitude
      : undefined) ??
    (lokasi &&
    isObject(lokasi.koordinat) &&
    typeof (lokasi.koordinat as any).lat === 'number'
      ? (lokasi.koordinat as any).lat
      : undefined);

  const lon =
    (lokasi && typeof lokasi.lon === 'number' ? lokasi.lon : undefined) ??
    (typeof (data as any).longitude === 'number'
      ? (data as any).longitude
      : undefined) ??
    (lokasi &&
    isObject(lokasi.koordinat) &&
    typeof (lokasi.koordinat as any).lon === 'number'
      ? (lokasi.koordinat as any).lon
      : undefined);

  const coords =
    typeof lat === 'number' && typeof lon === 'number'
      ? `${lat}, ${lon}`
      : undefined;

  const metadata = isObject((data as any).metadata)
    ? ((data as any).metadata as JSONObject)
    : undefined;
  const updatedAt =
    (metadata &&
      typeof metadata.last_update === 'string' &&
      metadata.last_update) ||
    (typeof (data as any).update === 'string' && (data as any).update) ||
    (typeof (data as any).last_update === 'string' &&
      (data as any).last_update) ||
    (typeof (data as any).timestamp === 'string' && (data as any).timestamp) ||
    (() => {
      const v = findFirstValueByKey(data, 'local_datetime');
      return typeof v === 'string' || typeof v === 'number'
        ? String(v)
        : undefined;
    })();

  return { location, coords, updatedAt };
}

function extractTimeseries(data: JSONValue): Array<{
  time: string;
  temp?: number | string;
  humidity?: number | string;
  wind?: string;
  summary?: string;
}> {
  const out: Array<{
    time: string;
    temp?: number | string;
    humidity?: number | string;
    wind?: string;
    summary?: string;
  }> = [];
  if (!data) return out;

  const arrays = findArraysDeep(data).filter((arr) =>
    arr.some(
      (x) =>
        isObject(x) &&
        ('time' in x || 'jam' in x || 'datetime' in x || 'tanggal' in x)
    )
  );

  const first = arrays[0];
  if (!first) return out;

  for (const item of first) {
    if (!isObject(item)) continue;

    const time =
      (item.time as JSONValue) ??
      (item.jam as JSONValue) ??
      (item.datetime as JSONValue) ??
      (item.tanggal as JSONValue) ??
      (item.valid_time as JSONValue) ??
      (item.local_time as JSONValue) ??
      '';

    const temp =
      (item as any).temp ??
      (item as any).temperature ??
      (item as any).t ??
      (item as any).suhu;
    const humidity =
      (item as any).hu ?? // ⬅️ ambil 'hu' dulu
      (item as any).humidity ??
      (item as any).rh ??
      (item as any).kelembapan;
    const windVal =
      (item as any).wind ??
      (item as any).angin ??
      (item as any).wind_speed ??
      (item as any).ws;
    const windDir =
      (item as any).wind_dir ?? (item as any).wd ?? (item as any).arah_angin;
    const weatherStr =
      (item as any).weather ??
      (item as any).cuaca ??
      (item as any).weather_code ??
      (item as any).kondisi ??
      (item as any).icon;

    const wind =
      windVal != null && windDir != null
        ? `${windVal} (${windDir})`
        : windVal != null
        ? String(windVal)
        : undefined;

    out.push({
      time: String(time ?? ''),
      temp:
        temp != null
          ? typeof temp === 'number' || typeof temp === 'string'
            ? temp
            : String(temp)
          : undefined,
      humidity:
        humidity != null
          ? typeof humidity === 'number' || typeof humidity === 'string'
            ? humidity
            : String(humidity)
          : undefined,
      wind,
      summary: weatherStr != null ? String(weatherStr) : undefined,
    });
  }

  return out;
}

function findArraysDeep(obj: JSONValue): JSONArray[] {
  const acc: JSONArray[] = [];
  const visit = (x: JSONValue) => {
    if (isArray(x)) {
      acc.push(x);
      x.forEach((y) => visit(y));
      return;
    }
    if (isObject(x)) {
      Object.values(x).forEach((v) => visit(v));
    }
  };
  visit(obj);
  return acc;
}

function formatDate(v?: string): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('id-ID', { hour12: false, timeZone: 'Asia/Jakarta' });
}
