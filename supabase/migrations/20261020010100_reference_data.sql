-- Phase 2 · Reference data: provinces, vehicle brands, shop settings.

-- ---------------------------------------------------------------------------
-- Provinces (77), Thai names only: plates show the province in Thai, so the
-- app shows it in Thai in both languages. Thai plates are unique only together
-- with the province. sort_order: Bangkok first, then Thai dictionary order.
-- ---------------------------------------------------------------------------
create table public.provinces (
  id         smallint primary key,
  name_th    text not null unique,
  sort_order smallint not null unique
);

comment on table public.provinces is 'Thai provinces for vehicle plates (reference data, read-only).';

insert into public.provinces (id, name_th, sort_order) values
  (1, 'กรุงเทพมหานคร', 1),
  (2, 'กระบี่', 2),
  (3, 'กาญจนบุรี', 3),
  (4, 'กาฬสินธุ์', 4),
  (5, 'กำแพงเพชร', 5),
  (6, 'ขอนแก่น', 6),
  (7, 'จันทบุรี', 7),
  (8, 'ฉะเชิงเทรา', 8),
  (9, 'ชลบุรี', 9),
  (10, 'ชัยนาท', 10),
  (11, 'ชัยภูมิ', 11),
  (12, 'ชุมพร', 12),
  (13, 'เชียงราย', 13),
  (14, 'เชียงใหม่', 14),
  (15, 'ตรัง', 15),
  (16, 'ตราด', 16),
  (17, 'ตาก', 17),
  (18, 'นครนายก', 18),
  (19, 'นครปฐม', 19),
  (20, 'นครพนม', 20),
  (21, 'นครราชสีมา', 21),
  (22, 'นครศรีธรรมราช', 22),
  (23, 'นครสวรรค์', 23),
  (24, 'นนทบุรี', 24),
  (25, 'นราธิวาส', 25),
  (26, 'น่าน', 26),
  (27, 'บึงกาฬ', 27),
  (28, 'บุรีรัมย์', 28),
  (29, 'ปทุมธานี', 29),
  (30, 'ประจวบคีรีขันธ์', 30),
  (31, 'ปราจีนบุรี', 31),
  (32, 'ปัตตานี', 32),
  (33, 'พระนครศรีอยุธยา', 33),
  (34, 'พะเยา', 34),
  (35, 'พังงา', 35),
  (36, 'พัทลุง', 36),
  (37, 'พิจิตร', 37),
  (38, 'พิษณุโลก', 38),
  (39, 'เพชรบุรี', 39),
  (40, 'เพชรบูรณ์', 40),
  (41, 'แพร่', 41),
  (42, 'ภูเก็ต', 42),
  (43, 'มหาสารคาม', 43),
  (44, 'มุกดาหาร', 44),
  (45, 'แม่ฮ่องสอน', 45),
  (46, 'ยโสธร', 46),
  (47, 'ยะลา', 47),
  (48, 'ร้อยเอ็ด', 48),
  (49, 'ระนอง', 49),
  (50, 'ระยอง', 50),
  (51, 'ราชบุรี', 51),
  (52, 'ลพบุรี', 52),
  (53, 'ลำปาง', 53),
  (54, 'ลำพูน', 54),
  (55, 'เลย', 55),
  (56, 'ศรีสะเกษ', 56),
  (57, 'สกลนคร', 57),
  (58, 'สงขลา', 58),
  (59, 'สตูล', 59),
  (60, 'สมุทรปราการ', 60),
  (61, 'สมุทรสงคราม', 61),
  (62, 'สมุทรสาคร', 62),
  (63, 'สระแก้ว', 63),
  (64, 'สระบุรี', 64),
  (65, 'สิงห์บุรี', 65),
  (66, 'สุโขทัย', 66),
  (67, 'สุพรรณบุรี', 67),
  (68, 'สุราษฎร์ธานี', 68),
  (69, 'สุรินทร์', 69),
  (70, 'หนองคาย', 70),
  (71, 'หนองบัวลำภู', 71),
  (72, 'อ่างทอง', 72),
  (73, 'อำนาจเจริญ', 73),
  (74, 'อุดรธานี', 74),
  (75, 'อุตรดิตถ์', 75),
  (76, 'อุทัยธานี', 76),
  (77, 'อุบลราชธานี', 77);

-- ---------------------------------------------------------------------------
-- Vehicle brands: a picker list, shown in English only (also in the Thai UI).
-- vehicles.brand stores the English name when picked (free text still allowed).
-- aliases are for SEARCH only, never displayed: Thai spellings and nicknames,
-- so "โตโยต้า" finds Toyota and "เบนซ์" finds Mercedes-Benz.
-- ---------------------------------------------------------------------------
create table public.vehicle_brands (
  name_en    text primary key check (char_length(btrim(name_en)) between 1 and 60),
  aliases    text[] not null default '{}',
  sort_order smallint not null default 100
);

comment on table public.vehicle_brands is 'Brand picker list (English names) + search-only aliases.';
comment on column public.vehicle_brands.aliases is 'Search-only alternative spellings (Thai, nicknames). Never displayed.';

insert into public.vehicle_brands (name_en, aliases, sort_order) values
  ('Toyota',        '{"โตโยต้า"}',                                          1),
  ('Honda',         '{"ฮอนด้า"}',                                           2),
  ('Isuzu',         '{"อีซูซุ"}',                                            3),
  ('Mitsubishi',    '{"มิตซูบิชิ","มิตซู"}',                                   4),
  ('Nissan',        '{"นิสสัน"}',                                           5),
  ('Mazda',         '{"มาสด้า"}',                                           6),
  ('Ford',          '{"ฟอร์ด"}',                                            7),
  ('MG',            '{"เอ็มจี"}',                                            8),
  ('Suzuki',        '{"ซูซูกิ"}',                                            9),
  ('Chevrolet',     '{"เชฟโรเลต","เชฟ","chevy"}',                           10),
  ('BYD',           '{"บีวายดี"}',                                           11),
  ('GWM',           '{"เกรท วอลล์","great wall","haval","ฮาวาล","ora","โอร่า"}', 12),
  ('Mercedes-Benz', '{"เมอร์เซเดส-เบนซ์","เบนซ์","benz","mercedes"}',          13),
  ('BMW',           '{"บีเอ็มดับเบิลยู","บีเอ็ม"}',                               14),
  ('Hyundai',       '{"ฮุนได","ฮุนได้"}',                                      15),
  ('Kia',           '{"เกีย"}',                                              16),
  ('Subaru',        '{"ซูบารุ"}',                                            17),
  ('Lexus',         '{"เล็กซัส"}',                                           18),
  ('Volvo',         '{"วอลโว่"}',                                            19),
  ('Volkswagen',    '{"โฟล์คสวาเกน","โฟล์ค","vw"}',                            20),
  ('Peugeot',       '{"เปอโยต์"}',                                           21),
  ('Hino',          '{"ฮีโน่"}',                                             22),
  ('Tesla',         '{"เทสล่า"}',                                            23),
  ('Neta',          '{"เนต้า"}',                                             24);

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
