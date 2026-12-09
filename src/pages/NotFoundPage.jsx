import { Link } from 'react-router-dom';
import Button from '../components/common/Button';
import { HiHome } from 'react-icons/hi2';

const NotFoundPage = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
      <div className="text-center space-y-6 max-w-md">
        <div className="text-7xl font-mono font-medium tabular-nums text-[#163D2B]">404</div>
        <div>
          <h1 className="text-2xl font-medium text-[#181A18] mb-2">Halaman tidak ditemukan</h1>
          <p className="text-sm text-[#525652] leading-relaxed">
            Halaman yang Anda buka tidak tersedia atau alamatnya telah berpindah.
          </p>
        </div>
        <div className="pt-1">
          <Link to="/">
            <Button icon={HiHome} size="lg">
              Kembali ke beranda
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
