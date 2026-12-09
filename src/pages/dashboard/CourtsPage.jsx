import BasecampScheduleManager from '../../components/courts/BasecampScheduleManager';
import JuniorGroupScheduleManager from '../../components/courts/JuniorGroupScheduleManager';

const CourtsPage = () => {
  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[rgba(24,26,24,0.09)]">
        <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
          Jadwal Operasional
        </h1>
        <p className="text-sm text-[#525652] mt-1 max-w-2xl leading-relaxed">
          Atur jadwal operasional basecamp dan terbitkan jadwal kelas Junior Group yang bisa dipilih member.
        </p>
      </div>

      <BasecampScheduleManager />
      <JuniorGroupScheduleManager />
    </div>
  );
};

export default CourtsPage;
