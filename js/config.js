/* ==========================================================
   CẤU HÌNH MẶC ĐỊNH — KHÔNG CHỨA DỮ LIỆU SÁCH THẬT TRÊN GITHUB
   ========================================================== */

window.SNOOPY_CONFIG = {
  STORAGE_KEY: 'snoopy_bookshelf_data_v4',
  SETTINGS_KEY: 'snoopy_bookshelf_settings_v2',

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
    unlocked: false,
    shelfTitle: 'Tủ Sách Chung',
    mascotUrl: '',
    activeUser: '',
    budgetCap: 2000000
  },

  CURATED_QUOTES: [
    {
      text: 'Giữa thế gian rộng lớn, hạnh phúc dịu dàng nhất là có một góc nhỏ bình yên để cùng nhau lật mở từng trang sách và giữ lại những ngày tháng ấm áp.',
      source: 'Tủ sách chung'
    },
    {
      text: 'Đọc chung một cuốn sách là cách dịu dàng nhất để hai tâm hồn cùng đi qua một miền ký ức.',
      source: 'Cảm hứng đọc sách'
    },
    {
      text: 'Có những câu chuyện khép lại ở trang cuối, nhưng sự rung động và ấm áp thì ở lại rất lâu trong tim.',
      source: 'Dư âm trang sách'
    },
    {
      text: 'Khi bạn thực sự khao khát một điều gì, cả vũ trụ sẽ hợp lực giúp bạn đạt được.',
      source: 'Nhà Giả Kim — Paulo Coelho'
    },
    {
      text: 'Vị ngọt của cuộc đời đôi khi đến từ một cái ôm dịu dàng và một trái tim biết lắng nghe.',
      source: 'Cây Cam Ngọt Của Tôi — José Mauro de Vasconcelos'
    },
    {
      text: 'Tuổi thơ là khoảng trời trong trẻo nhất mà mỗi lần mở trang sách ra, ta lại thấy lòng mình dịu lại.',
      source: 'Tôi Thấy Hoa Vàng Trên Cỏ Xanh — Nguyễn Nhật Ánh'
    },
    {
      text: 'Mỗi cuốn sách trên kệ không chỉ chứa chữ nghĩa, mà còn lưu giữ một khoảng thời gian ta đã sống thật chậm và thật sâu.',
      source: 'Góc đọc sách'
    },
    {
      text: 'Người ta chỉ nhìn thấy rõ bằng trái tim. Điều cốt yếu thì mắt thường không thấy được.',
      source: 'Hoàng Tử Bé — Antoine de Saint-Exupéry'
    },
    {
      text: 'Một căn phòng không có sách cũng giống như một cơ thể không có linh hồn.',
      source: 'Marcus Tullius Cicero'
    },
    {
      text: 'Đọc một cuốn sách hay cũng như trò chuyện với những tâm hồn đẹp nhất của mọi thời đại.',
      source: 'René Descartes'
    },
    {
      text: 'Người đọc sách sống nghìn cuộc đời trước khi nhắm mắt; kẻ không bao giờ đọc chỉ sống duy nhất một lần.',
      source: 'George R.R. Martin'
    },
    {
      text: 'Hạnh phúc không phải là đi tìm những điều xa xôi, mà là biết trân trọng sự bình yên ngay trong từng trang giấy hôm nay.',
      source: 'Góc bình yên'
    },
    {
      text: 'Sách là giấc mơ mà bạn có thể cầm trọn trong đôi bàn tay mình.',
      source: 'Neil Gaiman'
    },
    {
      text: 'Khi thế giới ngoài kia quá ồn ào, hãy mở một trang sách — ở đó luôn có một khoảng lặng dành riêng cho bạn.',
      source: 'Thư viện nhỏ'
    },
    {
      text: 'Hãy giữ đầu ngẩng cao... đó là bí quyết dịu dàng nhất của cuộc sống.',
      source: 'Peanuts — Charles M. Schulz'
    }
  ],

  DEFAULT_DATA: {
    members: [],
    books: [],
    logs: []
  }
};
