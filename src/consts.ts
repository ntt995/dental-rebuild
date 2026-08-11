/** Site-wide constants: identity, contact details and navigation. */

export const SITE = {
  origin: "https://saigondental.vn",
  domain: "saigondental.vn",
  name: "Nha Khoa Saigon",
  /** Brand word on its own, for logos and mid-sentence mentions. */
  short: "Saigon",
  legalName: "NHA KHOA SAIGON DENTAL CARE",
  tagline:
    "Niềng răng, nhổ răng khôn, cấy ghép implant, hàm tháo lắp, bọc răng sứ, tẩy trắng răng, điều trị tủy răng",
  locale: "vi-VN",
} as const;

export const CONTACT = {
  street: "5A Tân Canh",
  ward: "phường Tân Sơn Hòa",
  city: "TP. Hồ Chí Minh",
  addressLine: "5A Tân Canh, phường Tân Sơn Hòa, TP. HCM",
  phones: ["0789334848", "0926334848"],
  phoneDisplay: ["078 933 4848", "0926 33 4848"],
  email: "contact@saigondental.vn",
  mapUrl: "https://maps.google.com/?q=Nha+Khoa+Saigon+5A+T%C3%A2n+Canh+TP+HCM",
  // Placeholders: replace once the brand's own accounts exist.
  zalo: "https://zalo.me/0789334848",
  messenger: "https://m.me/NHAKHOASAIGON.SAIGONDENTAL",
  facebook: "https://www.facebook.com/NHAKHOASAIGON.SAIGONDENTAL",
  geo: { lat: 10.787, lng: 106.6665 },
  openingHours: "Mo-Su 08:00-20:00",
} as const;

export const LEGAL = {
  business: "Đăng ký hộ kinh doanh số 41B8151223 cấp ngày 27/04/2021",
  license:
    "Giấy phép hoạt động số: 10668/HCM-GPHĐ. Do Sở Y tế TP Hồ Chí Minh cấp ngày 20/12/2024",
} as const;

export type NavItem = {
  label: string;
  href: string;
  children?: { label: string; href: string }[];
};

/** Mirrors the original two-level primary menu. */
export const NAV: NavItem[] = [
  {
    label: "Niềng răng",
    href: "/dich-vu/nieng-rang",
    children: [
      { label: "Niềng răng mắc cài", href: "/dich-vu/nieng-rang-mac-cai" },
      { label: "Niềng răng trong suốt", href: "/dich-vu/nieng-rang-trong-suot" },
    ],
  },
  {
    label: "Trồng răng implant",
    href: "/dich-vu/trong-rang-implant",
    children: [
      {
        label: "Trồng răng implant toàn hàm",
        href: "/dich-vu/trong-rang-implant-toan-ham",
      },
    ],
  },
  {
    label: "Nha khoa thẩm mỹ",
    href: "/dich-vu/nha-khoa-tham-my",
    children: [
      { label: "Bọc răng sứ", href: "/dich-vu/boc-rang-su" },
      { label: "Dán sứ veneer", href: "/dich-vu/dan-su-veneer" },
      { label: "Chữa cười hở lợi", href: "/dich-vu/dich-vu-chua-cuoi-ho-loi" },
      {
        label: "Trám răng Inlay Onlay Overlay",
        href: "/dich-vu/tram-rang-inlay-onlay-overlay",
      },
      { label: "Tẩy trắng răng", href: "/dich-vu/tay-trang-rang" },
    ],
  },
  {
    label: "Nha khoa tổng quát",
    href: "/dich-vu/nha-khoa-tong-quat",
    children: [
      { label: "Cạo vôi răng", href: "/dich-vu/cao-voi-rang" },
      { label: "Trám răng", href: "/dich-vu/tram-rang" },
      { label: "Điều trị tủy răng", href: "/dich-vu/dieu-tri-tuy-rang" },
      { label: "Nhổ răng khôn", href: "/dich-vu/nho-rang-khon" },
      { label: "Điều trị viêm nướu", href: "/dich-vu/dieu-tri-viem-nuou" },
      { label: "Điều trị viêm nha chu", href: "/dich-vu/dieu-tri-viem-nha-chu" },
      { label: "Hàm tháo lắp", href: "/dich-vu/ham-thao-lap" },
    ],
  },
  { label: "Bảng giá", href: "/bang-gia-nha-khoa" },
  { label: "Đặt lịch khám", href: "/dat-lich-kham" },
  { label: "Liên hệ", href: "/lien-he-nha-khoa-saigon" },
  { label: "Kiến thức nha khoa", href: "/category/kien-thuc-nha-khoa" },
  { label: "Tin tức sự kiện", href: "/category/tin-tuc-su-kien" },
];

export const CATEGORY_LABELS: Record<string, string> = {
  "kien-thuc-nha-khoa": "Kiến thức nha khoa",
  "tin-tuc-su-kien": "Tin tức sự kiện",
  "thanh-tich": "Thành tích",
};

/** Services shown in the homepage grid, in the original order. */
export const FEATURED_SERVICES = [
  "trong-rang-implant",
  "nieng-rang",
  "nho-rang-khon",
  "ham-thao-lap",
  "cao-voi-rang",
  "dieu-tri-viem-nuou",
  "dieu-tri-tuy-rang",
  "tram-rang",
  "boc-rang-su",
  "dan-su-veneer",
  "tay-trang-rang",
  "dich-vu-chua-cuoi-ho-loi",
] as const;
