/* ==========================================================
   BỘ ICON & MINH HỌA NHÂN VẬT SNOOPY (PEANUTS COMIC LINE-ART)
   ========================================================== */

window.SNOOPY_ICONS = {
  // 1. Hero: Snoopy nằm đọc sách trên mái nhà chó đỏ + chú chim vàng Woodstock
  hero: `
    <svg viewBox="0 0 120 100" class="snoopy-hero-svg" aria-hidden="true">
      <!-- Bầu trời & mây nhỏ -->
      <path d="M12,22 Q16,15 23,18 Q28,13 34,19 Q39,19 38,24 L11,24 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Nhà chó đỏ -->
      <rect x="26" y="58" width="68" height="36" fill="#D93829" stroke="#1A1A1A" stroke-width="2.6" rx="2"/>
      <polygon points="16,60 60,34 104,60" fill="#D93829" stroke="#1A1A1A" stroke-width="2.6" stroke-linejoin="round"/>
      <line x1="28" y1="53" x2="92" y2="53" stroke="#1A1A1A" stroke-width="1.5" opacity="0.25"/>
      <path d="M49,94 L49,73 A11,11 0 0,1 71,73 L71,94 Z" fill="#1A1A1A"/>
      <!-- Snoopy nằm sấp trên nóc nhà -->
      <!-- Thân & đuôi -->
      <path d="M36,41 C32,37 33,31 38,32" fill="none" stroke="#1A1A1A" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="52" cy="40" rx="16" ry="7.5" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.4"/>
      <ellipse cx="47" cy="39" rx="4.5" ry="3" fill="#1A1A1A"/>
      <!-- Vòng cổ đỏ -->
      <line x1="65" y1="35" x2="67" y2="44" stroke="#D93829" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Đầu Snoopy -->
      <path d="M66,35 C66,24 76,21 85,24 C92,26 94,32 89,37 C85,40 73,41 66,39 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Tai đen đặc trưng -->
      <ellipse cx="70" cy="36" rx="4.8" ry="8.5" transform="rotate(14 70 36)" fill="#1A1A1A"/>
      <!-- Mũi tròn đen & mắt cười -->
      <circle cx="91.5" cy="27.5" r="3" fill="#1A1A1A"/>
      <path d="M78,28 Q80,26 82,28" fill="none" stroke="#1A1A1A" stroke-width="2" stroke-linecap="round"/>
      <!-- Cuốn sách mở màu vàng trước mặt -->
      <path d="M77,44 L88,40 L99,44 L99,51 L88,48 L77,51 Z" fill="#F4C430" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round"/>
      <line x1="88" y1="40" x2="88" y2="48" stroke="#1A1A1A" stroke-width="1.8"/>
      <!-- Woodstock (chim vàng nhỏ) đậu trên bụng Snoopy -->
      <circle cx="51" cy="28" r="4.2" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.8"/>
      <path d="M48,24 L46,20 M51,24 L50,19 M53,24 L55,20" stroke="#1A1A1A" stroke-width="1.5" stroke-linecap="round"/>
      <polygon points="55,27 60,28.5 55,30" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="53" cy="27.5" r="0.9" fill="#1A1A1A"/>
    </svg>
  `,

  // 2. Snoopy ôm chồng sách (Tổng tủ sách)
  total: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#E5F5F6" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Mặt Snoopy -->
      <path d="M12,24 C12,14 21,11 29,14 C35,16 36,22 31,26 C27,29 17,29 12,26 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.2"/>
      <ellipse cx="15.5" cy="25" rx="3.8" ry="6.8" transform="rotate(10 15.5 25)" fill="#1A1A1A"/>
      <circle cx="33.5" cy="17.5" r="2.6" fill="#1A1A1A"/>
      <circle cx="24" cy="18" r="1.4" fill="#1A1A1A"/>
      <!-- Chồng sách màu sắc bên dưới -->
      <rect x="13" y="31" width="22" height="5" rx="1.5" fill="#D93829" stroke="#1A1A1A" stroke-width="1.8"/>
      <rect x="15" y="36" width="20" height="5" rx="1.5" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.8"/>
    </svg>
  `,

  // 3. Snoopy đang đọc sách (Đang đọc / Reading)
  reading: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#FFF4CC" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Mái nhà đỏ nhỏ -->
      <polygon points="8,36 24,25 40,36" fill="#D93829" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round"/>
      <!-- Đầu Snoopy đọc sách -->
      <path d="M13,22 C13,13 21,11 28,13 C33,15 34,20 30,24 C26,26 17,26 13,24 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <ellipse cx="16" cy="23" rx="3.5" ry="6" transform="rotate(12 16 23)" fill="#1A1A1A"/>
      <circle cx="32.5" cy="16.5" r="2.4" fill="#1A1A1A"/>
      <path d="M23,17 Q24.5,15.5 26,17" fill="none" stroke="#1A1A1A" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Cuốn sách nhỏ -->
      <path d="M24,29 L31,26 L38,29 L38,34 L31,32 L24,34 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="31" y1="26" x2="31" y2="32" stroke="#1A1A1A" stroke-width="1.5"/>
    </svg>
  `,

  // 4. Snoopy Happy Dance! (Đã đọc / Completed)
  completed: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#D8F3DC" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Nốt nhạc vui -->
      <path d="M35,12 L35,18 M35,12 L39,11 L39,16" fill="none" stroke="#D93829" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="33.5" cy="18.5" r="1.8" fill="#D93829"/>
      <circle cx="37.5" cy="16.5" r="1.8" fill="#D93829"/>
      <!-- Snoopy ngẩng mặt cười nhảy múa -->
      <path d="M13,23 C12,15 19,11 27,13 C32,14 33,20 29,24 C25,27 17,27 13,23 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <ellipse cx="14.5" cy="23" rx="3.4" ry="6.2" transform="rotate(24 14.5 23)" fill="#1A1A1A"/>
      <circle cx="31" cy="15.5" r="2.4" fill="#1A1A1A"/>
      <path d="M21,17 Q23,14.5 25,17" fill="none" stroke="#1A1A1A" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Thân & chân nhảy -->
      <ellipse cx="22" cy="32" rx="6" ry="7" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <line x1="19" y1="27" x2="25" y2="27" stroke="#D93829" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M18,38 L14,41 M26,38 L30,36" stroke="#1A1A1A" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `,

  // 5. Snoopy Wishlist Letter (Sắp mua / Wishlist)
  wishlist: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#FDE8E6" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Mặt Snoopy -->
      <path d="M12,21 C12,13 20,10 27,12 C32,14 33,19 29,22 C25,25 16,25 12,21 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <ellipse cx="15" cy="21" rx="3.2" ry="5.6" transform="rotate(10 15 21)" fill="#1A1A1A"/>
      <circle cx="31" cy="14.5" r="2.3" fill="#1A1A1A"/>
      <circle cx="22.5" cy="15.5" r="1.3" fill="#1A1A1A"/>
      <!-- Phong thư Wishlist -->
      <rect x="13" y="27" width="22" height="14" rx="2" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <polyline points="13,27 24,35 35,27" fill="none" stroke="#1A1A1A" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="24" cy="34.5" r="2.8" fill="#D93829"/>
    </svg>
  `,

  // 6. Snoopy & Woodstock chuyền sách (Đang mượn / Borrowed)
  borrowed: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#EDE7F6" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Snoopy bên trái -->
      <path d="M9,23 C9,16 15,14 21,16 C25,17 25,22 22,25 C18,27 12,27 9,23 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.9"/>
      <ellipse cx="11.5" cy="24" rx="2.8" ry="5" fill="#1A1A1A"/>
      <circle cx="23.5" cy="18" r="2" fill="#1A1A1A"/>
      <!-- Woodstock bên phải -->
      <circle cx="34" cy="21" r="5" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.8"/>
      <path d="M32,16 L31,12 M35,16 L36,12" stroke="#1A1A1A" stroke-width="1.5" stroke-linecap="round"/>
      <polygon points="29,21 25,22.5 29,23.5" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.4" stroke-linejoin="round"/>
      <!-- Cuốn sách ở giữa -->
      <rect x="17" y="30" width="14" height="9" rx="1.5" fill="#D93829" stroke="#1A1A1A" stroke-width="1.8"/>
      <line x1="24" y1="30" x2="24" y2="39" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>
  `,

  // 7. Writer Snoopy bên máy đánh chữ (Nhật ký nhóm & Quote Banner)
  writer: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#FFFDF7" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Snoopy -->
      <path d="M12,20 C12,12 20,10 27,12 C32,14 33,19 29,22 C25,24 16,24 12,20 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <ellipse cx="15" cy="20" rx="3.2" ry="5.5" transform="rotate(10 15 20)" fill="#1A1A1A"/>
      <circle cx="31" cy="14.5" r="2.2" fill="#1A1A1A"/>
      <circle cx="22.5" cy="15.5" r="1.3" fill="#1A1A1A"/>
      <!-- Máy đánh chữ cổ điển -->
      <rect x="17" y="24" width="14" height="7" rx="1" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="1.6"/>
      <line x1="20" y1="27" x2="28" y2="27" stroke="#1A1A1A" stroke-width="1.4"/>
      <path d="M12,31 L36,31 L39,40 L9,40 Z" fill="#457B9D" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round"/>
      <line x1="15" y1="35" x2="33" y2="35" stroke="#FFFDF7" stroke-width="2" stroke-dasharray="2 2"/>
    </svg>
  `,

  // 8. Snoopy & Bát ngân sách (Ngân sách / Budget)
  budget: `
    <svg viewBox="0 0 48 48" class="snoopy-ico" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#FFF4CC" stroke="#1A1A1A" stroke-width="2.2"/>
      <!-- Snoopy -->
      <path d="M12,21 C12,13 20,10 27,12 C32,14 33,19 29,22 C25,24 16,24 12,21 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2"/>
      <ellipse cx="15" cy="21" rx="3.2" ry="5.5" transform="rotate(10 15 21)" fill="#1A1A1A"/>
      <circle cx="31" cy="14.5" r="2.2" fill="#1A1A1A"/>
      <circle cx="22.5" cy="15.5" r="1.3" fill="#1A1A1A"/>
      <!-- Bát đỏ đặc trưng đựng đồng xu vàng -->
      <circle cx="20" cy="28" r="3" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.5"/>
      <circle cx="27" cy="28" r="3" fill="#F4C430" stroke="#1A1A1A" stroke-width="1.5"/>
      <path d="M11,30 L37,30 L34,40 L14,40 Z" fill="#D93829" stroke="#1A1A1A" stroke-width="2" stroke-linejoin="round"/>
    </svg>
  `,

  // 9. Dấu chân Snoopy nhỏ (dùng trang trí & tiến độ)
  paw: `
    <svg viewBox="0 0 24 24" class="snoopy-paw" aria-hidden="true">
      <ellipse cx="12" cy="15" rx="5.2" ry="4.2" fill="#1A1A1A"/>
      <circle cx="6.5" cy="9.5" r="2.1" fill="#1A1A1A"/>
      <circle cx="10.2" cy="6.8" r="2.1" fill="#1A1A1A"/>
      <circle cx="14.4" cy="7.2" r="2.1" fill="#1A1A1A"/>
      <circle cx="17.8" cy="10.2" r="2" fill="#1A1A1A"/>
    </svg>
  `,

  // 10. Cảnh trống (Snoopy suy tư bên kệ sách)
  empty: `
    <svg viewBox="0 0 120 90" class="snoopy-empty-svg" aria-hidden="true">
      <rect x="24" y="64" width="72" height="8" rx="2" fill="#D93829" stroke="#1A1A1A" stroke-width="2.4"/>
      <path d="M40,42 C40,28 52,24 64,28 C73,31 75,39 68,45 C62,49 47,49 40,45 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.4"/>
      <ellipse cx="44" cy="44" rx="5" ry="9" transform="rotate(12 44 44)" fill="#1A1A1A"/>
      <circle cx="71.5" cy="32" r="3.2" fill="#1A1A1A"/>
      <circle cx="57" cy="34" r="1.8" fill="#1A1A1A"/>
      <ellipse cx="53" cy="56" rx="9" ry="9" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="2.4"/>
      <line x1="47" y1="49" x2="59" y2="49" stroke="#D93829" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Dấu chấm hỏi comic -->
      <text x="82" y="30" font-family="Fredoka, sans-serif" font-size="22" font-weight="700" fill="#D93829">?</text>
    </svg>
  `
};
