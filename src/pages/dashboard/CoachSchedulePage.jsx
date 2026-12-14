import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCoachSchedule,
  addCoachSchedule,
  updateCoachSchedule,
  deleteCoachSchedules,
  toggleCoachScheduleSlot,
} from '../../services/coachService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import { DAYS_OF_WEEK, TIME_SLOTS } from '../../utils/constants';
import { HiClock, HiPlus, HiTrash, HiCheck, HiXMark } from 'react-icons/hi2';

const HOURLY_TIME_SLOTS = TIME_SLOTS.filter((slot) => slot.endsWith(':00'));
const HOURLY_END_TIME_SLOTS = [...HOURLY_TIME_SLOTS, '22:00'];

const CoachSchedulePage = () => {
  const { userProfile } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedScheduleIds, setSelectedScheduleIds] = useState([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingSchedules, setDeletingSchedules] = useState(false);
  const [availabilitySaving, setAvailabilitySaving] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    dayOfWeek: '',
    startTime: '',
    endTime: '',
  });

  const coachId = userProfile?.uid;
  const coachName = userProfile?.displayName;

  const fetchSchedules = async () => {
    if (!coachId) return;
    setLoading(true);
    try {
      const data = await getCoachSchedule(coachId);
      setSchedules(data);
      setSelectedScheduleIds((selected) => selected.filter((id) => data.some((schedule) => schedule.id === id)));
    } catch (err) {
      console.error('Error fetching schedules:', err);
      setErrorMsg(err?.message || 'Gagal memuat jadwal ketersediaan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!coachId) return;
    let active = true;
    getCoachSchedule(coachId)
      .then((data) => {
        if (!active) return;
        setSchedules(data);
        setSelectedScheduleIds((selected) => selected.filter((id) => data.some((schedule) => schedule.id === id)));
      })
      .catch((err) => {
        console.error('Error fetching schedules:', err);
        if (active) setErrorMsg(err?.message || 'Gagal memuat jadwal ketersediaan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [coachId]);

  const handleAdd = async () => {
    if (!formData.dayOfWeek || !formData.startTime || !formData.endTime) {
      setErrorMsg('Pilih hari, jam mulai, dan jam selesai terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      await addCoachSchedule({
        coachId,
        coachName,
        dayOfWeek: Number(formData.dayOfWeek),
        startTime: formData.startTime,
        endTime: formData.endTime,
      });
      setErrorMsg('');
      setModalOpen(false);
      setFormData({ dayOfWeek: '', startTime: '', endTime: '' });
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menambahkan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (scheduleId, isAvailable) => {
    if (availabilitySaving) return;
    setAvailabilitySaving(true);
    setErrorMsg('');
    try {
      await updateCoachSchedule(scheduleId, { isAvailable: !isAvailable });
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengubah status jadwal.');
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const handleQuickMatrixToggle = async (dayIndex, slotStart) => {
    if (availabilitySaving) return;
    setErrorMsg('');
    setAvailabilitySaving(true);
    try {
      await toggleCoachScheduleSlot({
        coachId,
        coachName,
        dayOfWeek: dayIndex,
        startTime: slotStart,
      });
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Slot memiliki booking aktif sehingga tidak dapat dinonaktifkan.');
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const handleDelete = async (scheduleId) => {
    setSelectedScheduleIds((selected) =>
      selected.includes(scheduleId) ? selected : [...selected, scheduleId]
    );
    setDeleteModalOpen(true);
  };

  const handleDeleteSelected = async () => {
    if (selectedScheduleIds.length === 0 || deletingSchedules) return;
    setDeletingSchedules(true);
    setErrorMsg('');
    try {
      const { deletedCount } = await deleteCoachSchedules(selectedScheduleIds);
      setSelectedScheduleIds([]);
      setDeleteModalOpen(false);
      setSuccessMsg(`${deletedCount} slot jadwal berhasil dihapus.`);
      setTimeout(() => setSuccessMsg(''), 3000);
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menghapus jadwal.');
    } finally {
      setDeletingSchedules(false);
    }
  };

  const allScheduleIds = schedules.map((schedule) => schedule.id);
  const allSchedulesSelected =
    allScheduleIds.length > 0 && selectedScheduleIds.length === allScheduleIds.length;
  const toggleScheduleSelection = (scheduleId) => {
    setSelectedScheduleIds((selected) =>
      selected.includes(scheduleId)
        ? selected.filter((id) => id !== scheduleId)
        : [...selected, scheduleId]
    );
  };

  // Group schedules by day
  const groupedByDay = DAYS_OF_WEEK.reduce((acc, day, index) => {
    acc[index] = schedules.filter((s) => s.dayOfWeek === index);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Jadwal Ketersediaan
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Atur ketersediaan per jam. Slot yang sudah terisi booking Member tidak dapat dinonaktifkan.
          </p>
        </div>
        <Button icon={HiPlus} onClick={() => setModalOpen(true)}>
          Tambah Jadwal Rentang
        </Button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          {successMsg}
        </div>
      )}

      {/* Matriks Toggle Cepat per Hari & Jam */}
      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Matriks Jam Ketersediaan Mingguan</h3>
            <p className="text-xs text-slate-500 mt-1">
              Pilih jam mulai dalam interval penuh satu jam.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-700" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-100 border border-slate-200" />
              Tidak aktif
            </span>
          </div>
        </div>
        <div className="space-y-2.5">
          {DAYS_OF_WEEK.map((dayName, dayIdx) => {
            const daySlots = HOURLY_TIME_SLOTS.map((slot) => {
              const endHour = Number(slot.slice(0, 2)) + 1;
              const slotEnd = `${String(endHour).padStart(2, '0')}:00`;
              const matched = schedules.find(
                (s) =>
                  Number(s.dayOfWeek) === dayIdx &&
                  s.isAvailable &&
                  s.startTime <= slot &&
                  s.endTime >= slotEnd
              );
              return { slot, isAvailable: Boolean(matched?.isAvailable) };
            });
            const activeCount = daySlots.filter((item) => item.isAvailable).length;

            return (
              <div
                key={dayIdx}
                className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:items-start sm:gap-3"
              >
                <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-1.5 sm:pt-1">
                  <span className="text-xs font-bold text-slate-800">{dayName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    activeCount > 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200/70 text-slate-500'
                  }`}>
                    {activeCount} aktif
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {daySlots.map(({ slot, isAvailable }) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => handleQuickMatrixToggle(dayIdx, slot)}
                      disabled={availabilitySaving}
                      aria-pressed={isAvailable}
                      className={`min-w-[2.9rem] rounded-md border px-1.5 py-1.5 text-center text-[11px] font-semibold transition-colors ${
                        isAvailable
                          ? 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'border-slate-200 bg-white text-slate-500 hover:border-emerald-400 hover:bg-emerald-50'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Schedule by Day */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Daftar Jadwal</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={allScheduleIds.length === 0}
              onClick={() =>
                setSelectedScheduleIds(allSchedulesSelected ? [] : allScheduleIds)
              }
            >
              {allSchedulesSelected ? 'Batal pilih semua' : 'Pilih semua'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={HiTrash}
              disabled={selectedScheduleIds.length === 0}
              onClick={() => setDeleteModalOpen(true)}
            >
              Hapus pilihan ({selectedScheduleIds.length})
            </Button>
          </div>
        </div>
        {DAYS_OF_WEEK.map((day, dayIndex) => {
          const daySchedules = groupedByDay[dayIndex] || [];

          return (
            <Card key={dayIndex}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-900">{day}</h3>
                <Badge color={daySchedules.length > 0 ? 'green' : 'gray'}>
                  {daySchedules.length} slot
                </Badge>
              </div>

              {daySchedules.length === 0 ? (
                <p className="text-sm text-gray-400 italic">Tidak ada jadwal untuk hari ini.</p>
              ) : (
                <div className="space-y-2">
                  {daySchedules.map((schedule) => (
                    <div
                      key={schedule.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        schedule.isAvailable
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedScheduleIds.includes(schedule.id)}
                        onChange={() => toggleScheduleSelection(schedule.id)}
                        aria-label={`Pilih jadwal ${day} ${schedule.startTime} sampai ${schedule.endTime}`}
                        className="h-4 w-4 shrink-0 rounded border-gray-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <div className="flex items-center gap-3">
                        <HiClock className={`w-4 h-4 ${schedule.isAvailable ? 'text-emerald-600' : 'text-gray-400'}`} />
                        <span className="text-sm font-medium text-gray-900">
                          {schedule.startTime} - {schedule.endTime}
                        </span>
                        <Badge color={schedule.isAvailable ? 'green' : 'red'}>
                          {schedule.isAvailable ? 'Tersedia' : 'Nonaktif'}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleToggle(schedule.id, schedule.isAvailable)}
                          disabled={availabilitySaving}
                          className={`p-1.5 rounded-lg transition-colors ${
                            schedule.isAvailable
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={schedule.isAvailable ? 'Nonaktifkan' : 'Aktifkan'}
                        >
                          {schedule.isAvailable ? (
                            <HiXMark className="w-4 h-4" />
                          ) : (
                            <HiCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDelete(schedule.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          title="Hapus"
                        >
                          <HiTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => !deletingSchedules && setDeleteModalOpen(false)}
        title="Hapus jadwal terpilih"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Hapus {selectedScheduleIds.length} slot jadwal yang dipilih? Slot dengan booking
            member terkonfirmasi tidak dapat dihapus.
          </p>
          {errorMsg && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {errorMsg}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={deletingSchedules}
              onClick={() => setDeleteModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              icon={HiTrash}
              loading={deletingSchedules}
              onClick={handleDeleteSelected}
            >
              Hapus jadwal
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Schedule Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Jadwal" size="sm">
        <div className="space-y-4">
          <Select
            id="dayOfWeek"
            label="Hari"
            value={formData.dayOfWeek}
            onChange={(e) => setFormData((p) => ({ ...p, dayOfWeek: e.target.value }))}
            options={DAYS_OF_WEEK.map((day, i) => ({ value: i, label: day }))}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              id="startTime"
              label="Mulai"
              value={formData.startTime}
              onChange={(e) => setFormData((p) => ({ ...p, startTime: e.target.value }))}
              options={HOURLY_TIME_SLOTS.map((t) => ({ value: t, label: t }))}
              required
            />
            <Select
              id="endTime"
              label="Selesai"
              value={formData.endTime}
              onChange={(e) => setFormData((p) => ({ ...p, endTime: e.target.value }))}
              options={HOURLY_END_TIME_SLOTS.filter((t) => t > formData.startTime).map((t) => ({ value: t, label: t }))}
              required
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">
              Batal
            </Button>
            <Button onClick={handleAdd} loading={saving} className="flex-1">
              Simpan
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default CoachSchedulePage;
