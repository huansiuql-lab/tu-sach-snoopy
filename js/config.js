/* ==========================================================
   CẤU HÌNH MẶC ĐỊNH & DỮ LIỆU MẪU (MOCK DATA)
   ========================================================== */

window.SNOOPY_CONFIG = {
  STORAGE_KEY: 'snoopy_bookshelf_data_v1',
  SETTINGS_KEY: 'snoopy_bookshelf_settings_v1',

  STANDARD_GENRES: [
    'Văn học & Tiểu thuyết',
    'Trinh thám & Tâm lý tội phạm',
    'Kỹ năng & Phát triển bản thân',
    'Kinh doanh, Tài chính & Quản trị',
    'Tâm lý, Gia đình & Đời sống',
    'Khoa học, Lịch sử & Xã hội',
    'Truyện tranh / Manga / Comic',
    'Thiếu nhi & Khác'
  ],

  RECOMMEND_OPTIONS: [
    'Nên đọc ngay',
    'Đọc thư giãn cuối tuần',
    'Đọc lướt tham khảo',
    'Tùy gu cá nhân'
  ],

  STATUS_META: {
    reading: {
      label: 'Đang đọc',
      snoopyTag: 'Snoopy on the Doghouse',
      icon: '🏠',
      pillClass: 'pill-reading'
    },
    completed: {
      label: 'Đã đọc',
      snoopyTag: 'Happy Dance!',
      icon: '🎵',
      pillClass: 'pill-completed'
    },
    wishlist: {
      label: 'Sắp mua',
      snoopyTag: 'Wishlist Letter',
      icon: '✉️',
      pillClass: 'pill-wishlist'
    }
  },

  COVER_COLORS: ['#FFF4CC', '#FDE8E6', '#E5F5F6', '#D8F3DC', '#EDE7F6', '#FFE5D9'],

  DEFAULT_SETTINGS: {
    apiUrl: '',
    pin: '',
    shelfTitle: 'Tủ Sách Nhà Snoopy',
    mascotUrl: '',
    activeUser: 'Thành viên 1',
    budgetCap: 2000000
  },

  DEFAULT_DATA: {
    members: ['Thành viên 1', 'Thành viên 2'],
    books: [
      {
        id: 'BK-001',
        title: 'Peanuts Tuyển Tập — Cuộc Đời Của Snoopy',
        author: 'Charles M. Schulz',
        volume: 'Tập 1',
        status: 'completed',
        format: 'Truyện tranh',
        genre: 'Truyện tranh / Manga / Comic',
        owner: 'Thành viên 1',
        currentHolder: 'Thành viên 1',
        progress: 100,
        price: 145000,
        priority: 'Cao',
        rating: 5,
        location: 'Kệ phòng khách - Tầng 1',
        link: '',
        coverUrl: '',
        quote: 'Hãy giữ đầu ngẩng cao... đó là bí quyết của cuộc sống.',
        updatedAt: '2026-12-20'
      },
      {
        id: 'BK-002',
        title: 'Nhà Giả Kim',
        author: 'Paulo Coelho',
        volume: '',
        status: 'reading',
        format: 'Sách giấy',
        genre: 'Văn học & Tiểu thuyết',
        owner: 'Thành viên 1',
        currentHolder: 'Thành viên 2',
        progress: 65,
        price: 79000,
        priority: 'Trung bình',
        rating: 4,
        location: 'Đang cho mượn',
        link: '',
        coverUrl: '',
        quote: 'Khi bạn thực sự khao khát một điều gì, cả vũ trụ sẽ hợp lực giúp bạn đạt được.',
        updatedAt: '2026-12-22'
      },
      {
        id: 'BK-003',
        title: 'Atomic Habits — Thay Đổi Tí Hon Hiệu Quả Bất Ngờ',
        author: 'James Clear',
        volume: '',
        status: 'reading',
        format: 'Ebook',
        genre: 'Kỹ năng & Phát triển bản thân',
        owner: 'Thành viên 2',
        currentHolder: 'Thành viên 2',
        progress: 40,
        price: 115000,
        priority: 'Trung bình',
        rating: 5,
        location: 'Kindle / Google Drive',
        link: 'https://jamesclear.com/atomic-habits',
        coverUrl: '',
        quote: 'Bạn không vươn tới tầm mục tiêu của mình, bạn rơi xuống tầm hệ thống của mình.',
        updatedAt: '2026-12-21'
      },
      {
        id: 'BK-004',
        title: 'Doraemon Tuyển Tập Tranh Truyện Ngắn',
        author: 'Fujiko F. Fujio',
        volume: 'Boxset Tập 1–10',
        status: 'wishlist',
        format: 'Truyện tranh',
        genre: 'Truyện tranh / Manga / Comic',
        owner: 'Chung',
        currentHolder: '',
        progress: 0,
        price: 250000,
        priority: 'Cao',
        rating: 0,
        location: 'Dự kiến mua dịp cuối năm',
        link: '',
        coverUrl: '',
        quote: 'Bộ truyện đọc thư giãn cuối tuần cho cả hai người.',
        updatedAt: '2026-12-23'
      },
      {
        id: 'BK-005',
        title: 'Tâm Lý Học Về Tiền',
        author: 'Morgan Housel',
        volume: '',
        status: 'completed',
        format: 'Sách giấy',
        genre: 'Kinh doanh, Tài chính & Quản trị',
        owner: 'Thành viên 2',
        currentHolder: 'Thành viên 2',
        progress: 100,
        price: 168000,
        priority: 'Trung bình',
        rating: 5,
        location: 'Kệ làm việc - Ngăn trên',
        link: '',
        coverUrl: '',
        quote: 'Làm giàu là một chuyện, giữ được sự giàu có lại là một kỹ năng hoàn toàn khác.',
        updatedAt: '2026-12-18'
      },
      {
        id: 'BK-006',
        title: 'Cây Cam Ngọt Của Tôi',
        author: 'José Mauro de Vasconcelos',
        volume: '',
        status: 'wishlist',
        format: 'Sách giấy',
        genre: 'Văn học & Tiểu thuyết',
        owner: 'Thành viên 1',
        currentHolder: '',
        progress: 0,
        price: 108000,
        priority: 'Trung bình',
        rating: 0,
        location: 'Danh sách mua đợt tới',
        link: '',
        coverUrl: '',
        quote: '',
        updatedAt: '2026-12-22'
      }
    ],
    logs: [
      {
        logId: 'LG-001',
        bookId: 'BK-001',
        member: 'Thành viên 1',
        action: 'Đánh giá',
        rating: 5,
        note: '[Đọc thư giãn cuối tuần] Hài hước nhẹ nhàng, đọc mỗi tối vài trang rất chữa lành.',
        date: '2026-12-20'
      },
      {
        logId: 'LG-002',
        bookId: 'BK-002',
        member: 'Thành viên 2',
        action: 'Mượn sách',
        rating: 0,
        note: 'Mượn đọc cuối tuần, đã đọc đến đoạn tới sa mạc.',
        date: '2026-12-22'
      },
      {
        logId: 'LG-003',
        bookId: 'BK-005',
        member: 'Thành viên 1',
        action: 'Đánh giá',
        rating: 5,
        note: '[Nên đọc ngay] Dễ hiểu, nhiều câu chuyện thực tế về quản lý tài chính cá nhân.',
        date: '2026-12-19'
      }
    ]
  }
};
