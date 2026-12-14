import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { getAllCoaches } from '../../services/memberService';
import {
  closeJuniorGroupSession,
  createJuniorGroupSession,
  getJuniorGroupSessions,
} from '../../services/juniorGroupSessionService';
import { HiAcademicCap, HiCalendarDays, HiClock, HiMapPin, HiUserGroup } from 'react-icons/hi2';

const localDateString = (date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};

const JuniorGroupScheduleManager = () => {
  const [sessions, setSessions] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [closingSessionId, setClosingSessionId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [todayDate] = useState(() => localDateString(new Date()));
  const [form, setForm] = useState(() => ({
    date: localDateString(new Date()),
    startTime: '08:00',
    venueName: '',
    coachId: '',
  }));

  const loadManagerData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [sessionRows, coachRows] = await Promise.all([
        getJuniorGroupSessions(true),
        getAllCoaches(),
      ]);
      setSessions(Array.isArray(sessionRows) ? sessionRows : []);
      setCoaches(Array.isArray(coachRows) ? coachRows : []);
    } catch (loadError) {
      setError(loadError.message || 'Gagal memuat jadwal Junior Group.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getJuniorGroupSessions(true), getAllCoaches()])
      .then(([sessionRows, coachRows]) => {
        if (!active) return;
        setSessions(Array.isArray(sessionRows) ? sessionRows : []);
        setCoaches(Array.isArray(coachRows) ? coachRows : []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Gagal memuat jadwal Junior Group.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateSession = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await createJuniorGroupSession(form);
      setForm((current) => ({ ...current, venueName: '' }));
      setSuccess('Jadwal kelas Junior Group berhasil diterbitkan.');
      await loadManagerData();
    } catch (saveError) {
      setError(saveError.message || 'Gagal menerbitkan jadwal Junior Group.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseSession = async (sessionId) => {
    setClosingSessionId(sessionId);
    setError('');
    setSuccess('');
    try {
      await closeJuniorGroupSession(sessionId);
      setSuccess('Jadwal kelas ditutup dan tidak dapat dipilih member.');
      await loadManagerData();
    } catch (closeError) {
      setError(closeError.message || 'Gagal menutup jadwal kelas.');
    } finally {
      setClosingSessionId('');
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-sky-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <HiAcademicCap className="h-5 w-5 text-sky-800" />
          Jadwal Kelas Junior Group
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Admin menentukan tanggal, tempat, dan coach. Durasi setiap kelas 2 jam dengan kuota maksimal 13 peserta.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {success}
        </p>
      )}

      <form onSubmit={handleCreateSession} className="grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Tanggal kelas
          <input
            required
            type="date"
            min={todayDate}
            value={form.date}
            onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Jam mulai
          <input
            required
            type="time"
            value={form.startTime}
            onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <span className="mt-1 block text-xs font-normal text-slate-500">Durasi otomatis 2 jam.</span>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Tempat kelas
          <input
            required
            maxLength={255}
            value={form.venueName}
            onChange={(event) => setForm((current) => ({ ...current, venueName: event.target.value }))}
            placeholder="Contoh: The Racket Club (TRC)"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Coach
          <select
            required
            value={form.coachId}
            onChange={(event) => setForm((current) => ({ ...current, coachId: event.target.value }))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">Pilih coach</option>
            {coaches.map((coach) => (
              <option key={coach.uid || coach.id} value={coach.uid || coach.id}>
                {coach.displayName || coach.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={saving || loading || coaches.length === 0}
          className="rounded-lg bg-sky-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2"
        >
          {saving ? 'Menerbitkan jadwal...' : 'Terbitkan Jadwal Kelas'}
        </button>
      </form>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">Jadwal kelas dan kuota</h3>
        {loading ? (
          <p className="text-sm text-slate-500">Memuat jadwal...</p>
        ) : sessions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            Belum ada jadwal kelas Junior Group.
          </p>
        ) : (
          sessions.map((session) => {
            const isFull = session.reservedCount >= session.capacity;
            return (
              <article
                key={session.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                  <span className="flex items-center gap-2">
                    <HiCalendarDays className="h-4 w-4 text-sky-800" />
                    {format(new Date(`${session.date}T00:00:00`), 'dd/MM/yyyy')}
                  </span>
                  <span className="flex items-center gap-2">
                    <HiClock className="h-4 w-4 text-sky-800" />
                    {session.startTime}–{session.endTime}
                  </span>
                  <span className="flex items-center gap-2">
                    <HiMapPin className="h-4 w-4 text-sky-800" />
                    {session.venueName}
                  </span>
                  <span className="flex items-center gap-2">
                    <HiAcademicCap className="h-4 w-4 text-sky-800" />
                    {session.coachName}
                  </span>
                  <span className="flex items-center gap-2 sm:col-span-2">
                    <HiUserGroup className="h-4 w-4 text-sky-800" />
                    {session.reservedCount}/{session.capacity} peserta
                    {isFull && <strong className="text-red-700">· Penuh</strong>}
                    {session.status === 'closed' && <strong className="text-slate-500">· Ditutup</strong>}
                  </span>
                </div>
                {session.status === 'open' && (
                  <button
                    type="button"
                    disabled={closingSessionId === session.id}
                    onClick={() => handleCloseSession(session.id)}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    {closingSessionId === session.id ? 'Menutup...' : 'Tutup Jadwal'}
                  </button>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};

export default JuniorGroupScheduleManager;
