import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCoachSchedule,
  addCoachSchedule,
  updateCoachSchedule,
  deleteCoachSchedule,
} from '../../services/coachService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import { DAYS_OF_WEEK, TIME_SLOTS } from '../../utils/constants';
import { HiClock, HiPlus, HiTrash, HiCheck, HiXMark } from 'react-icons/hi2';

const CoachSchedulePage = () => {
  const { userProfile, isAdmin } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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
    } catch (err) {
      console.error('Error fetching schedules:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, [coachId]);

  const handleAdd = async () => {
    if (!formData.dayOfWeek || !formData.startTime || !formData.endTime) return;

    setSaving(true);
    try {
      await addCoachSchedule({
        coachId,
        coachName,
        dayOfWeek: Number(formData.dayOfWeek),
        startTime: formData.startTime,
        endTime: formData.endTime,
      });
      setModalOpen(false);
      setFormData({ dayOfWeek: '', startTime: '', endTime: '' });
      await fetchSchedules();
    } catch (err) {
      console.error('Error adding schedule:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (scheduleId, isAvailable) => {
    setErrorMsg('');
    try {
      await updateCoachSchedule(scheduleId, { isAvailable: !isAvailable });
      setSuccessMsg(`Slot berhasil ${!isAvailable ? 'diaktifkan' : 'dinonaktifkan'}.`);
      setTimeout(() => setSuccessMsg(''), 3000);
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengubah status jadwal.');
    }
  };

  const handleQuickMatrixToggle = async (dayIndex, slotStart) => {
    setErrorMsg('');
    const hourNum = parseInt(slotStart.split(':')[0], 10);
    const slotEnd = `${String(hourNum + 1).padStart(2, '0')}:${slotStart.split(':')[1]}`;
    const existing = schedules.find(
      (s) => Number(s.dayOfWeek) === dayIndex && s.startTime <= slotStart && s.endTime >= slotEnd
    );
    try {
      if (existing) {
        await updateCoachSchedule(existing.id, { isAvailable: !existing.isAvailable });
      } else {
        await addCoachSchedule({
          coachId,
          coachName,
          dayOfWeek: dayIndex,
          startTime: slotStart,
          endTime: slotEnd,
        });
      }
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Slot memiliki booking aktif sehingga tidak dapat dinonaktifkan.');
    }
  };

  const handleDelete = async (scheduleId) => {
    if (!window.confirm('Hapus jadwal ini?')) return;
    setErrorMsg('');
    try {
      await deleteCoachSchedule(scheduleId);
      setSuccessMsg('Slot jadwal dihapus.');
      setTimeout(() => setSuccessMsg(''), 3000);
      await fetchSchedules();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menghapus jadwal.');
    }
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
            Atur hari dan jam kerja Anda. Slot yang sudah terisi booking Member tidak dapat dinonaktifkan.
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
        <div className="mb-3">
          <h3 className="font-bold text-slate-900 text-sm">Matriks Jam Ketersediaan Mingguan</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik jam untuk mengaktifkan/menonaktifkan ketersediaan cepat 1 jam per slot.
          </p>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[680px] space-y-2">
            {DAYS_OF_WEEK.map((dayName, dayIdx) => (
              <div key={dayIdx} className="flex items-center gap-2">
                <span className="w-20 text-xs font-bold text-slate-700 shrink-0">{dayName}</span>
                <div className="flex flex-wrap gap-1">
                  {TIME_SLOTS.slice(0, -1).map((slot) => {
                    const matched = schedules.find(
                      (s) => Number(s.dayOfWeek) === dayIdx && s.startTime <= slot && s.endTime > slot
                    );
                    const isAvail = Boolean(matched?.isAvailable);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleQuickMatrixToggle(dayIdx, slot)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                          isAvail
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Schedule by Day */}
      <div className="space-y-4">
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
              options={TIME_SLOTS.map((t) => ({ value: t, label: t }))}
              required
            />
            <Select
              id="endTime"
              label="Selesai"
              value={formData.endTime}
              onChange={(e) => setFormData((p) => ({ ...p, endTime: e.target.value }))}
              options={TIME_SLOTS.filter((t) => t > formData.startTime).map((t) => ({ value: t, label: t }))}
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
