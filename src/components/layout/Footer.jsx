import React from 'react';
import { Link } from 'react-router-dom';
import BrandMark from '../common/BrandMark';

const Footer = () => {
  return (
    <footer className="bg-[#F7F6F2] border-t border-[rgba(24,26,24,0.09)] text-[#525652] py-12 px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <Link to="/" className="inline-flex items-center mb-3">
            <BrandMark subtitle="Medan" />
          </Link>
          <p className="text-sm text-[#525652] mt-2 max-w-md leading-relaxed">
            Komunitas dan fasilitas latihan tenis dengan dukungan pelatih resmi berlisensi di Medan.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-medium text-[#181A18] mb-3">
            Akses cepat
          </h4>
          <ul className="space-y-2 text-sm text-[#525652]">
            <li>
              <Link to="/" className="hover:text-[#163D2B] transition-colors">
                Beranda
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-[#163D2B] transition-colors">
                Daftar member
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-[#163D2B] transition-colors">
                Masuk akun
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-medium text-[#181A18] mb-3">
            Karir &amp; kemitraan
          </h4>
          <ul className="space-y-2 text-sm text-[#525652]">
            <li>
              <Link to="/careers" className="hover:text-[#163D2B] transition-colors">
                Lamar jadi pelatih
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-6xl mx-auto border-t border-[rgba(24,26,24,0.08)] mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[#666B66]">
        <p>&copy; {new Date().getFullYear()} Volta Tennis Club</p>
      </div>
    </footer>
  );
};

export default Footer;
