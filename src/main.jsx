// Mengimpor StrictMode untuk membantu mendeteksi potensi masalah saat mode development
import { StrictMode } from 'react';
// Mengimpor createRoot untuk memasang (render) aplikasi React ke dalam elemen HTML
import { createRoot } from 'react-dom/client';
// Mengimpor stylesheet global agar Tailwind CSS, HeroUI, dan tema FinTrack aktif
import './index.css';
// Mengimpor komponen utama App sebagai akar tampilan aplikasi
import App from './App.jsx';

// Mencari elemen HTML dengan id "root" lalu merender komponen App ke dalamnya
createRoot(document.getElementById('root')).render(
  // Membungkus App dengan StrictMode untuk pengecekan tambahan di mode development
  <StrictMode>
    {/* Komponen induk seluruh halaman dan logika aplikasi FinTrack */}
    <App />
  </StrictMode>
);
