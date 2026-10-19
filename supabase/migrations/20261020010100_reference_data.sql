-- Phase 2 · Reference data: provinces, vehicle brands, shop settings.

-- ---------------------------------------------------------------------------
-- Provinces (77, Thai + English). Thai plates are unique only together with
-- the province. sort_order: Bangkok first, then Thai dictionary order.
-- ---------------------------------------------------------------------------
create table public.provinces (
  id         smallint primary key,
  name_th    text not null unique,
  name_en    text not null unique,
  sort_order smallint not null unique
);

comment on table public.provinces is 'Thai provinces for vehicle plates (reference data, read-only).';

insert into public.provinces (id, name_th, name_en, sort_order) values
  (1,  'กรุงเทพมหานคร',   'Bangkok',                  1),
  (2,  'กระบี่',          'Krabi',                    2),
  (3,  'กาญจนบุรี',       'Kanchanaburi',             3),
  (4,  'กาฬสินธุ์',       'Kalasin',                  4),
  (5,  'กำแพงเพชร',       'Kamphaeng Phet',           5),
  (6,  'ขอนแก่น',         'Khon Kaen',                6),
  (7,  'จันทบุรี',        'Chanthaburi',              7),
  (8,  'ฉะเชิงเทรา',      'Chachoengsao',             8),
  (9,  'ชลบุรี',          'Chon Buri',                9),
  (10, 'ชัยนาท',          'Chai Nat',                 10),
  (11, 'ชัยภูมิ',         'Chaiyaphum',               11),
  (12, 'ชุมพร',           'Chumphon',                 12),
  (13, 'เชียงราย',        'Chiang Rai',               13),
  (14, 'เชียงใหม่',       'Chiang Mai',               14),
  (15, 'ตรัง',            'Trang',                    15),
  (16, 'ตราด',            'Trat',                     16),
  (17, 'ตาก',             'Tak',                      17),
  (18, 'นครนายก',         'Nakhon Nayok',             18),
  (19, 'นครปฐม',          'Nakhon Pathom',            19),
  (20, 'นครพนม',          'Nakhon Phanom',            20),
  (21, 'นครราชสีมา',      'Nakhon Ratchasima',        21),
  (22, 'นครศรีธรรมราช',   'Nakhon Si Thammarat',      22),
  (23, 'นครสวรรค์',       'Nakhon Sawan',             23),
  (24, 'นนทบุรี',         'Nonthaburi',               24),
  (25, 'นราธิวาส',        'Narathiwat',               25),
  (26, 'น่าน',            'Nan',                      26),
  (27, 'บึงกาฬ',          'Bueng Kan',                27),
  (28, 'บุรีรัมย์',       'Buri Ram',                 28),
  (29, 'ปทุมธานี',        'Pathum Thani',             29),
  (30, 'ประจวบคีรีขันธ์', 'Prachuap Khiri Khan',      30),
  (31, 'ปราจีนบุรี',      'Prachin Buri',             31),
  (32, 'ปัตตานี',         'Pattani',                  32),
  (33, 'พระนครศรีอยุธยา', 'Phra Nakhon Si Ayutthaya', 33),
  (34, 'พะเยา',           'Phayao',                   34),
  (35, 'พังงา',           'Phang Nga',                35),
  (36, 'พัทลุง',          'Phatthalung',              36),
  (37, 'พิจิตร',          'Phichit',                  37),
  (38, 'พิษณุโลก',        'Phitsanulok',              38),
  (39, 'เพชรบุรี',        'Phetchaburi',              39),
  (40, 'เพชรบูรณ์',       'Phetchabun',               40),
  (41, 'แพร่',            'Phrae',                    41),
  (42, 'ภูเก็ต',          'Phuket',                   42),
  (43, 'มหาสารคาม',       'Maha Sarakham',            43),
  (44, 'มุกดาหาร',        'Mukdahan',                 44),
  (45, 'แม่ฮ่องสอน',      'Mae Hong Son',             45),
  (46, 'ยโสธร',           'Yasothon',                 46),
  (47, 'ยะลา',            'Yala',                     47),
  (48, 'ร้อยเอ็ด',        'Roi Et',                   48),
  (49, 'ระนอง',           'Ranong',                   49),
  (50, 'ระยอง',           'Rayong',                   50),
  (51, 'ราชบุรี',         'Ratchaburi',               51),
  (52, 'ลพบุรี',          'Lop Buri',                 52),
  (53, 'ลำปาง',           'Lampang',                  53),
  (54, 'ลำพูน',           'Lamphun',                  54),
  (55, 'เลย',             'Loei',                     55),
  (56, 'ศรีสะเกษ',        'Si Sa Ket',                56),
  (57, 'สกลนคร',          'Sakon Nakhon',             57),
  (58, 'สงขลา',           'Songkhla',                 58),
  (59, 'สตูล',            'Satun',                    59),
  (60, 'สมุทรปราการ',     'Samut Prakan',             60),
  (61, 'สมุทรสงคราม',     'Samut Songkhram',          61),
  (62, 'สมุทรสาคร',       'Samut Sakhon',             62),
  (63, 'สระแก้ว',         'Sa Kaeo',                  63),
  (64, 'สระบุรี',         'Saraburi',                 64),
  (65, 'สิงห์บุรี',       'Sing Buri',                65),
  (66, 'สุโขทัย',         'Sukhothai',                66),
  (67, 'สุพรรณบุรี',      'Suphan Buri',              67),
  (68, 'สุราษฎร์ธานี',    'Surat Thani',              68),
  (69, 'สุรินทร์',        'Surin',                    69),
  (70, 'หนองคาย',         'Nong Khai',                70),
  (71, 'หนองบัวลำภู',     'Nong Bua Lam Phu',         71),
  (72, 'อ่างทอง',         'Ang Thong',                72),
  (73, 'อำนาจเจริญ',      'Amnat Charoen',            73),
  (74, 'อุดรธานี',        'Udon Thani',               74),
  (75, 'อุตรดิตถ์',       'Uttaradit',                75),
  (76, 'อุทัยธานี',       'Uthai Thani',              76),
  (77, 'อุบลราชธานี',     'Ubon Ratchathani',         77);

-- ---------------------------------------------------------------------------
-- Vehicle brands: a picker list (free text is still allowed on vehicles) and
-- search aliases, so "โตโยต้า" finds Toyota and "เบนซ์" finds Mercedes-Benz.
-- vehicles.brand stores name_en when picked from the list.
-- ---------------------------------------------------------------------------
create table public.vehicle_brands (
  name_en    text primary key check (char_length(btrim(name_en)) between 1 and 60),
  name_th    text not null unique,
  aliases    text[] not null default '{}',
  sort_order smallint not null default 100
);

comment on table public.vehicle_brands is 'Brand picker list + Thai/English search aliases.';

insert into public.vehicle_brands (name_en, name_th, aliases, sort_order) values
  ('Toyota',        'โตโยต้า',          '{}',                               1),
  ('Honda',         'ฮอนด้า',           '{}',                               2),
  ('Isuzu',         'อีซูซุ',            '{}',                               3),
  ('Mitsubishi',    'มิตซูบิชิ',         '{"มิตซู"}',                         4),
  ('Nissan',        'นิสสัน',           '{}',                               5),
  ('Mazda',         'มาสด้า',           '{}',                               6),
  ('Ford',          'ฟอร์ด',            '{}',                               7),
  ('MG',            'เอ็มจี',            '{}',                               8),
  ('Suzuki',        'ซูซูกิ',            '{}',                               9),
  ('Chevrolet',     'เชฟโรเลต',         '{"เชฟ","chevy"}',                   10),
  ('BYD',           'บีวายดี',           '{}',                               11),
  ('GWM',           'เกรท วอลล์ มอเตอร์', '{"great wall","haval","ฮาวาล","ora","โอร่า"}', 12),
  ('Mercedes-Benz', 'เมอร์เซเดส-เบนซ์',  '{"benz","เบนซ์","mercedes"}',        13),
  ('BMW',           'บีเอ็มดับเบิลยู',    '{"บีเอ็ม"}',                         14),
  ('Hyundai',       'ฮุนได',             '{"ฮุนได้"}',                        15),
  ('Kia',           'เกีย',              '{}',                               16),
  ('Subaru',        'ซูบารุ',            '{}',                               17),
  ('Lexus',         'เล็กซัส',           '{}',                               18),
  ('Volvo',         'วอลโว่',            '{}',                               19),
  ('Volkswagen',    'โฟล์คสวาเกน',       '{"vw","โฟล์ค"}',                     20),
  ('Peugeot',       'เปอโยต์',           '{}',                               21),
  ('Hino',          'ฮีโน่',             '{}',                               22),
  ('Tesla',         'เทสล่า',            '{}',                               23),
  ('Neta',          'เนต้า',             '{}',                               24);

-- ---------------------------------------------------------------------------
-- Shop settings (exactly one row): printed on invoices.
-- ---------------------------------------------------------------------------
create table public.shop_settings (
  id                 boolean primary key default true check (id),
  shop_name          text not null check (char_length(btrim(shop_name)) between 1 and 200),
  shop_name_en       text,
  address            text,
  address_en         text,
  phone              text,
  tax_id             text check (tax_id ~ '^\d{13}$'),
  -- Printed next to the tax ID on tax invoices, e.g. "สำนักงานใหญ่" or "สาขาที่ 00001".
  branch_label       text,
  vat_registered     boolean not null default false,
  default_vat_rate   numeric(5, 2) not null default 0 check (default_vat_rate between 0 and 30),
  -- false: VAT is added on top of the prices; true: prices already include VAT.
  prices_include_vat boolean not null default false,
  invoice_footer     text,
  created_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete set null,
  updated_at         timestamptz not null default now(),
  updated_by         uuid references public.profiles (id) on delete set null
);

comment on table public.shop_settings is 'Single row of shop details printed on invoices. Owner-editable.';

create trigger shop_settings_stamp
  before insert or update on public.shop_settings
  for each row execute function private.stamp_row();

insert into public.shop_settings (shop_name) values ('อู่ซ่อมรถ');

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.provinces enable row level security;
alter table public.vehicle_brands enable row level security;
alter table public.shop_settings enable row level security;

revoke insert, update, delete on public.provinces from authenticated;

create policy "provinces_select" on public.provinces
  for select to authenticated using ((select public.is_active_user()));

create policy "vehicle_brands_select" on public.vehicle_brands
  for select to authenticated using ((select public.is_active_user()));
create policy "vehicle_brands_write_owner" on public.vehicle_brands
  for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

revoke insert, delete on public.shop_settings from authenticated;
create policy "shop_settings_select" on public.shop_settings
  for select to authenticated using ((select public.is_active_user()));
create policy "shop_settings_update_owner" on public.shop_settings
  for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
