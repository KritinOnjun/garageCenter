-- Local development seed (runs on `pnpm db:reset`). Realistic Thai sample data:
-- 20 customers, 26 vehicles, ~18 months of repair history, cars currently in the
-- shop, invoices/payments and some "service due soon" reminders.
-- Users are not seeded here; run `pnpm db:dev-users` after a reset.

-- ---------------------------------------------------------------------------
-- Shop
-- ---------------------------------------------------------------------------
update public.shop_settings set
  shop_name      = 'อู่ช่างเอก ออโต้เซอร์วิส',
  shop_name_en   = 'Chang Ek Auto Service',
  address        = '128/4 ถนนลาดพร้าว แขวงจอมพล เขตจตุจักร กรุงเทพฯ 10900',
  address_en     = '128/4 Lat Phrao Road, Chom Phon, Chatuchak, Bangkok 10900',
  phone          = '02-512-3456, 081-345-6789',
  tax_id         = '0105556123453',
  branch_label   = 'สำนักงานใหญ่',
  invoice_footer = 'ขอบคุณที่ใช้บริการ รับประกันงานซ่อม 3 เดือน หรือ 5,000 กม.';

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
insert into public.customers (full_name, address, phone_1, phone_2, tax_id, tax_branch, note, created_at) values
  ('สมชาย ใจดี', '45/12 ซอยลาดพร้าว 71 แขวงลาดพร้าว เขตลาดพร้าว กรุงเทพฯ 10230', '081-234-5678', null, null, null, null, now() - interval '600 days'),
  ('สุภาพร วงศ์สวัสดิ์', '88/3 หมู่ 5 ต.บางกระสอ อ.เมือง จ.นนทบุรี 11000', '089-765-4321', '02-589-1234', null, null, null, now() - interval '590 days'),
  ('ประเสริฐ ศรีสุข', '123 ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพฯ 10400', '+66 86 111 2233', null, null, null, null, now() - interval '580 days'),
  ('วิไลวรรณ ทองดี', '9/9 ซอยสุขุมวิท 101/1 แขวงบางนาเหนือ เขตบางนา กรุงเทพฯ 10260', '0923456789', null, null, null, null, now() - interval '570 days'),
  ('ณัฐพล แก้วมณี', '56 หมู่ 2 ต.คลองหนึ่ง อ.คลองหลวง จ.ปทุมธานี 12120', '083-555-0101', null, null, null, null, now() - interval '560 days'),
  ('อรอุมา พรหมมา', '77/45 หมู่บ้านพฤกษา ต.บางพลีใหญ่ อ.บางพลี จ.สมุทรปราการ 10540', '095-222-3344', null, null, null, null, now() - interval '550 days'),
  ('ธนากร บุญมา', '14 ซอยรามคำแหง 24 แขวงหัวหมาก เขตบางกะปิ กรุงเทพฯ 10240', '087-890-1234', null, null, null, null, now() - interval '540 days'),
  ('กาญจนา สายทอง', '301 ถนนประชาชื่น แขวงบางซื่อ เขตบางซื่อ กรุงเทพฯ 10800', '061-234-9876', null, null, null, null, now() - interval '530 days'),
  ('วีระพงษ์ จันทร์เพ็ญ', '22/7 ถนนสุขุมวิท ต.บางปลาสร้อย อ.เมือง จ.ชลบุรี 20000', '081-777-8899', '038-123-456', null, null, null, now() - interval '520 days'),
  ('พิมพ์ชนก ศรีวงศ์', '65 ซอยงามวงศ์วาน 23 ต.บางเขน อ.เมือง จ.นนทบุรี 11000', '082-345-6789', null, null, null, null, now() - interval '510 days'),
  ('สมศักดิ์ รุ่งเรือง', '410 ถนนเพชรเกษม แขวงบางแค เขตบางแค กรุงเทพฯ 10160', '084-567-8901', null, null, null, null, now() - interval '500 days'),
  ('นภัสสร มีสุข', '19/2 ซอยพระราม 2 ซอย 50 แขวงแสมดำ เขตบางขุนเทียน กรุงเทพฯ 10150', '090-123-4567', null, null, null, null, now() - interval '490 days'),
  ('อนุชา ทองคำ', '7 หมู่ 9 ต.หนองปรือ อ.บางละมุง จ.ชลบุรี 20150', '081-999-0001', null, null, null, null, now() - interval '480 days'),
  ('ศิริพร แสงอรุณ', '250/18 ถนนรัชดาภิเษก แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพฯ 10310', '086-543-2109', null, null, null, null, now() - interval '470 days'),
  ('ชัยวัฒน์ ปัญญาดี', '33 ถนนนิมมานเหมินท์ ต.สุเทพ อ.เมือง จ.เชียงใหม่ 50200', '089-321-6547', '053-221-122', null, null, null, now() - interval '460 days'),
  ('รัตนา อินทร์แก้ว', '5/55 ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '098-765-1234', null, null, null, null, now() - interval '450 days'),
  ('บริษัท สยามขนส่งด่วน จำกัด', '999 หมู่ 4 ถนนเทพารักษ์ ต.บางเสาธง อ.บางเสาธง จ.สมุทรปราการ 10570', '02-123-4567', '081-400-5000', '0105548012346', 'สำนักงานใหญ่', 'ลูกค้าบริษัท วางบิลสิ้นเดือน ติดต่อคุณวรรณา ฝ่ายจัดซื้อ', now() - interval '440 days'),
  ('ปิยะพงษ์ วงศ์ใหญ่', '128 ซอยวัชรพล แขวงท่าแร้ง เขตบางเขน กรุงเทพฯ 10220', '0812223344', null, null, null, null, now() - interval '430 days'),
  ('จิราพร คำแก้ว', '44/1 หมู่ 3 ต.ไทรม้า อ.เมือง จ.นนทบุรี 11000', '093-456-7890', null, null, null, null, now() - interval '420 days'),
  ('ภานุวัฒน์ ศรีประเสริฐ', '70 ซอยอ่อนนุช 17 แขวงสวนหลวง เขตสวนหลวง กรุงเทพฯ 10250', '097-111-2222', null, null, null, 'ชอบให้โทรแจ้งก่อนเปลี่ยนอะไหล่ทุกครั้ง', now() - interval '410 days');

-- ---------------------------------------------------------------------------
-- Vehicles (owner looked up by name)
-- ---------------------------------------------------------------------------
insert into public.vehicles (customer_id, brand, model, year, color, vin, plate_type, plate_number, plate_province, note, created_at)
select c.id, v.brand, v.model, v.year, v.color, v.vin, v.plate_type::public.plate_type, v.plate_number, v.plate_province, v.note, c.created_at
from (values
  ('สมชาย ใจดี',               'Toyota',     'Vios',          2019, 'ขาว',        'MR053REH105123456', 'normal', '1กข 1234', 'กรุงเทพมหานคร', null),
  ('สมชาย ใจดี',               'Honda',      'Jazz',          2014, 'แดง',        null,                'normal', 'ฌญ 4567',  'กรุงเทพมหานคร', 'รถลูกสาว'),
  ('สุภาพร วงศ์สวัสดิ์',          'Honda',      'City',          2021, 'เทา',        'MRHGN5640MT012345', 'normal', '2ขค 5678', 'นนทบุรี',       null),
  ('ประเสริฐ ศรีสุข',            'Toyota',     'Fortuner',      2018, 'ดำ',         'MR0GA3FS301234567', 'normal', '7กก 8899', 'กรุงเทพมหานคร', null),
  ('วิไลวรรณ ทองดี',            'Mazda',      '2',             2020, 'แดง',        'MM0DJ2HAAKW012345', 'normal', '3กม 2468', 'กรุงเทพมหานคร', null),
  ('ณัฐพล แก้วมณี',             'Isuzu',      'D-Max',         2017, 'ขาว',        'MPATFR86JHT001234', 'normal', 'บธ 1357',  'ปทุมธานี',      'กระบะตอนเดียว ใช้ขนของ'),
  ('อรอุมา พรหมมา',             'Nissan',     'Almera',        2022, 'น้ำเงิน',     'MNTBB7A90N6012345', 'normal', '4กฎ 7777', 'สมุทรปราการ',   null),
  ('ธนากร บุญมา',              'Mitsubishi', 'Triton',        2016, 'เทา',        'MMTJJKK10GH012345', 'normal', 'ฒต 3210',  'กรุงเทพมหานคร', null),
  ('กาญจนา สายทอง',            'Honda',      'Civic',         2020, 'ขาว',        'MRHFC1650LP012345', 'normal', '5กร 1122', 'กรุงเทพมหานคร', null),
  ('วีระพงษ์ จันทร์เพ็ญ',          'Toyota',     'Hilux Revo',    2019, 'บรอนซ์เงิน',  'MR0KB3CD000123456', 'normal', 'ผจ 9087',  'ชลบุรี',        null),
  ('พิมพ์ชนก ศรีวงศ์',           'MG',         'ZS',            2021, 'ส้ม',         'LSJW74U98MZ012345', 'normal', '6กษ 4321', 'นนทบุรี',       null),
  ('สมศักดิ์ รุ่งเรือง',            'Toyota',     'Corolla Altis', 2015, 'ดำ',         'MR053ZEE4F0123456', 'normal', 'ฆฆ 5050',  'กรุงเทพมหานคร', null),
  ('นภัสสร มีสุข',               'Suzuki',     'Swift',         2018, 'ฟ้า',         'MMSZC83S0J0123456', 'normal', '8กล 6060', 'กรุงเทพมหานคร', null),
  ('อนุชา ทองคำ',               'Ford',       'Ranger',        2020, 'ดำ',         'MNCLSFE40LW123456', 'normal', 'ฒษ 7070',  'ชลบุรี',        null),
  ('ศิริพร แสงอรุณ',             'Honda',      'HR-V',          2019, 'ขาวมุก',      'MRHRU5870KP012345', 'normal', '9กพ 1010', 'กรุงเทพมหานคร', null),
  ('ชัยวัฒน์ ปัญญาดี',            'Toyota',     'Yaris',         2017, 'เหลือง',      'MR0B13F30H0123456', 'normal', 'กฉ 2020',  'เชียงใหม่',     null),
  ('รัตนา อินทร์แก้ว',            'Mazda',      'CX-5',          2022, 'แดง',        'JM0KF4W7A00123456', 'normal', '1ขบ 3030', 'กรุงเทพมหานคร', null),
  ('บริษัท สยามขนส่งด่วน จำกัด',   'Isuzu',      'D-Max',         2020, 'ขาว',        'MPATFS86JLT004545', 'normal', '3ฒล 4545', 'สมุทรปราการ',   'รถบริษัท คันที่ 1'),
  ('บริษัท สยามขนส่งด่วน จำกัด',   'Isuzu',      'D-Max',         2020, 'ขาว',        'MPATFS86JLT004546', 'normal', '3ฒล 4546', 'สมุทรปราการ',   'รถบริษัท คันที่ 2'),
  ('บริษัท สยามขนส่งด่วน จำกัด',   'Toyota',     'Hiace',         2019, 'ขาว',        'JTFSS22P0K0123456', 'normal', '40-1234',  'สมุทรปราการ',   'รถตู้รับส่งพนักงาน'),
  ('ปิยะพงษ์ วงศ์ใหญ่',           'Mitsubishi', 'Pajero Sport',  2021, 'ดำ',         'MMTGUKS10MH012345', 'normal', '2กอ 8080', 'กรุงเทพมหานคร', null),
  ('จิราพร คำแก้ว',              'Nissan',     'Navara',        2018, 'ส้ม',         'MNTVCUD40J0123456', 'normal', 'ฒร 9191',  'นนทบุรี',       null),
  ('ภานุวัฒน์ ศรีประเสริฐ',        'Toyota',     'Camry',         2020, 'เทา',        'MR0BA3HK400123456', 'normal', '7กธ 5555', 'กรุงเทพมหานคร', null),
  ('ภานุวัฒน์ ศรีประเสริฐ',        'BYD',        'Atto 3',        2026, 'ฟ้า',         'LGXCE4CB0S0123456', 'red',    'ก 1234',   'กรุงเทพมหานคร', 'รถใหม่ ยังเป็นป้ายแดง'),
  ('วิไลวรรณ ทองดี',            'Honda',      'CR-V',          2017, 'น้ำตาล',      'MRHRW1860HP012345', 'normal', 'ฎฎ 7171',  'กรุงเทพมหานคร', null),
  ('กาญจนา สายทอง',            'Mitsubishi', 'Xpander',       2023, 'ขาว',        'MMTNC1A20PH012345', 'normal', '1กศ 2323', 'กรุงเทพมหานคร', null)
) as v(owner, brand, model, year, color, vin, plate_type, plate_number, plate_province, note)
join public.customers c on c.full_name = v.owner;

-- ---------------------------------------------------------------------------
-- Repair scenarios used to generate history
-- ---------------------------------------------------------------------------
create temporary table seed_scenarios (
  code       int primary key,
  complaint  text not null,
  inspection text not null,
  items      jsonb not null,
  is_service boolean not null default false
);

insert into seed_scenarios values
  (1, 'ครบระยะ เช็คระยะ เปลี่ยนน้ำมันเครื่อง',
      'ตรวจเช็คตามระยะ น้ำมันเครื่องดำ ไส้กรองอากาศสกปรก ระบบเบรกและช่วงล่างปกติ',
      '[{"type":"part","description":"น้ำมันเครื่องกึ่งสังเคราะห์ 10W-40 (4 ลิตร)","quantity":1,"unit_price":1150},
        {"type":"part","description":"กรองน้ำมันเครื่อง","quantity":1,"unit_price":180},
        {"type":"part","description":"ไส้กรองอากาศ","quantity":1,"unit_price":420},
        {"type":"labor","description":"ค่าแรงเปลี่ยนถ่ายน้ำมันเครื่องและตรวจเช็คตามระยะ","quantity":1,"unit_price":350}]', true),
  (2, 'เบรกมีเสียงดังเวลาเหยียบ',
      'ผ้าเบรกหน้าเหลือ 2 มม. จานเบรกเป็นรอยเล็กน้อย น้ำมันเบรกเสื่อมสภาพ',
      '[{"type":"part","description":"ผ้าเบรกหน้า (ชุด)","quantity":1,"unit_price":1450},
        {"type":"part","description":"น้ำมันเบรก DOT 4","quantity":1,"unit_price":250},
        {"type":"labor","description":"ค่าแรงเปลี่ยนผ้าเบรกหน้าและเจียรจานเบรก","quantity":1,"unit_price":600}]', false),
  (3, 'แอร์ไม่ค่อยเย็น มีกลิ่นอับ',
      'น้ำยาแอร์ต่ำกว่ามาตรฐาน ตู้แอร์สกปรก ไส้กรองแอร์ตัน ไม่พบจุดรั่ว',
      '[{"type":"part","description":"น้ำยาแอร์ R134a","quantity":1,"unit_price":800},
        {"type":"part","description":"ไส้กรองแอร์","quantity":1,"unit_price":350},
        {"type":"labor","description":"ล้างตู้แอร์ (ไม่ถอดตู้)","quantity":1,"unit_price":1800},
        {"type":"labor","description":"เติมน้ำยาแอร์และเช็ครั่ว","quantity":1,"unit_price":300}]', false),
  (4, 'สตาร์ทติดยากตอนเช้า',
      'แบตเตอรี่เสื่อม วัดแรงดันได้ 11.9 V ไดชาร์จทำงานปกติ',
      '[{"type":"part","description":"แบตเตอรี่ 65 แอมป์","quantity":1,"unit_price":2650},
        {"type":"labor","description":"ตรวจเช็คระบบไฟชาร์จ","quantity":1,"unit_price":300}]', false),
  (5, 'ยางหน้าสึกไม่เท่ากัน พวงมาลัยสั่นที่ความเร็ว 100 กม./ชม.',
      'ยางหน้าสึกด้านในทั้งสองข้าง ศูนย์ล้อเพี้ยน ล้อไม่ได้ถ่วง',
      '[{"type":"part","description":"ยาง 185/60R15 (เส้น)","quantity":4,"unit_price":2400},
        {"type":"part","description":"จุ๊บลมยาง","quantity":4,"unit_price":50},
        {"type":"labor","description":"ถ่วงล้อ ตั้งศูนย์","quantity":1,"unit_price":600}]', false),
  (6, 'ช่วงล่างมีเสียงดังกึกกักเวลาขับผ่านลูกระนาด',
      'ลูกหมากปีกนกล่างหลวมทั้งสองข้าง บูชปีกนกแตก',
      '[{"type":"part","description":"ลูกหมากปีกนกล่าง","quantity":2,"unit_price":780},
        {"type":"part","description":"บูชปีกนก (ชุด)","quantity":1,"unit_price":950},
        {"type":"labor","description":"ค่าแรงเปลี่ยนลูกหมากและบูชปีกนก","quantity":1,"unit_price":1200},
        {"type":"labor","description":"ตั้งศูนย์ล้อ","quantity":1,"unit_price":400}]', false),
  (7, 'หม้อน้ำรั่ว ความร้อนขึ้นสูง',
      'หม้อน้ำรั่วซึมที่รังผึ้ง ท่อยางหม้อน้ำบนบวม น้ำยาหล่อเย็นเหลือน้อย',
      '[{"type":"part","description":"หม้อน้ำ","quantity":1,"unit_price":3200},
        {"type":"part","description":"ท่อยางหม้อน้ำบน","quantity":1,"unit_price":380},
        {"type":"part","description":"น้ำยาหล่อเย็น (ลิตร)","quantity":3,"unit_price":180},
        {"type":"labor","description":"ค่าแรงเปลี่ยนหม้อน้ำ","quantity":1,"unit_price":800}]', false),
  (8, 'ไฟเช็คเอนจิ้นโชว์ เครื่องสั่นตอนจอดติดไฟแดง',
      'สแกนพบโค้ด P0301 หัวเทียนสูบ 1 เสื่อม คอยล์จุดระเบิดปกติ',
      '[{"type":"part","description":"หัวเทียนอิริเดียม","quantity":4,"unit_price":420},
        {"type":"labor","description":"สแกนโค้ดและล้างค่า","quantity":1,"unit_price":300},
        {"type":"labor","description":"ค่าแรงเปลี่ยนหัวเทียน","quantity":1,"unit_price":300}]', false),
  (9, 'เกียร์ออโต้เปลี่ยนเกียร์กระตุก',
      'น้ำมันเกียร์ดำ มีกลิ่นไหม้เล็กน้อย ครบระยะเปลี่ยน',
      '[{"type":"part","description":"น้ำมันเกียร์ออโต้ ATF (ลิตร)","quantity":4,"unit_price":320},
        {"type":"part","description":"กรองน้ำมันเกียร์","quantity":1,"unit_price":650},
        {"type":"labor","description":"ค่าแรงถ่ายน้ำมันเกียร์","quantity":1,"unit_price":500}]', false),
  (10, 'มีเสียงหวีดจากห้องเครื่องตอนสตาร์ท',
      'สายพานหน้าเครื่องแตกลายงา ลูกรอกดันสายพานมีเสียง',
      '[{"type":"part","description":"สายพานหน้าเครื่อง","quantity":1,"unit_price":950},
        {"type":"part","description":"ลูกรอกดันสายพาน","quantity":1,"unit_price":1100},
        {"type":"labor","description":"ค่าแรงเปลี่ยนสายพานและลูกรอก","quantity":1,"unit_price":500},
        {"type":"other","description":"ค่าน้ำยาทำความสะอาดห้องเครื่อง","quantity":1,"unit_price":150}]', false);

-- ---------------------------------------------------------------------------
-- History: 1–4 past visits per vehicle, all delivered, invoiced and paid.
-- Visits are planned first, then inserted in date order so job and invoice
-- numbers run chronologically, as they would in real use.
-- ---------------------------------------------------------------------------
create temporary table seed_plan (
  vehicle_id  uuid not null,
  customer_id uuid not null,
  received_at timestamptz not null,
  mileage     int not null,
  code        int not null
);

do $$
declare
  v        record;
  v_visits int;
  v_at     timestamptz;
  v_km     int;
begin
  perform setseed(0.2569);
  for v in
    select id, customer_id, plate_type from public.vehicles order by created_at, plate_number
  loop
    continue when v.plate_type = 'red';  -- brand-new car: only a current job (below)
    v_visits := 1 + floor(random() * 4)::int;
    v_at := now() - interval '540 days' + random() * interval '90 days';
    v_km := 15000 + floor(random() * 60000)::int;
    for i in 1 .. v_visits loop
      exit when v_at > now() - interval '25 days';
      insert into seed_plan values (
        v.id, v.customer_id, v_at, v_km,
        case when i % 2 = 1 then 1 else 2 + floor(random() * 9)::int end);
      v_at := v_at + (90 + floor(random() * 120)::int) * interval '1 day';
      v_km := v_km + 4000 + floor(random() * 9000)::int;
    end loop;
  end loop;
end;
$$;

do $$
declare
  p         seed_plan;
  sc        seed_scenarios;
  v_job     uuid;
  v_invoice public.invoices;
  v_methods public.payment_method[] := array['cash', 'transfer', 'promptpay']::public.payment_method[];
begin
  for p in select * from seed_plan order by received_at loop
    select * into strict sc from seed_scenarios where code = p.code;

    insert into public.jobs (
      vehicle_id, customer_id, received_at, mileage_in, customer_complaint, inspection_report,
      status, completed_at, delivered_at, next_service_date, next_service_mileage, created_at
    ) values (
      p.vehicle_id, p.customer_id, p.received_at, p.mileage, sc.complaint, sc.inspection,
      'delivered', p.received_at + interval '5 hours', p.received_at + interval '1 day',
      case when sc.is_service then (p.received_at + interval '180 days')::date end,
      case when sc.is_service then p.mileage + 10000 end,
      p.received_at
    ) returning id into v_job;

    insert into public.job_items (job_id, type, description, quantity, unit_price, sort_order, created_at)
    select v_job, (e.item ->> 'type')::public.job_item_type, e.item ->> 'description',
           (e.item ->> 'quantity')::numeric, (e.item ->> 'unit_price')::numeric, e.ord::int, p.received_at
    from jsonb_array_elements(sc.items) with ordinality as e(item, ord);

    v_invoice := private.issue_invoice(
      v_job, case when random() < 0.2 then 100 else 0 end, 0, false, p.received_at + interval '5 hours');
    insert into public.payments (invoice_id, amount, method, paid_at, created_at)
    values (v_invoice.id, v_invoice.total, v_methods[1 + floor(random() * 3)::int],
            p.received_at + interval '1 day', p.received_at + interval '1 day');
  end loop;
end;
$$;

drop table seed_plan;

-- ---------------------------------------------------------------------------
-- Cars in the shop right now.
-- ---------------------------------------------------------------------------
do $$
declare
  r         record;
  sc        seed_scenarios;
  v_job     uuid;
  v_invoice public.invoices;
begin
  for r in
    select v.id, v.customer_id, x.status::public.job_status as status, x.hours, x.scenario, x.mileage, x.paid
    from (values
      ('2ขค 5678', 'received',      1,  2, 32150, null),
      ('7กก 8899', 'inspecting',    3,  8, 98420, null),
      ('บธ 1357',  'waiting_parts', 26, 7, 187300, null),
      ('5กร 1122', 'in_progress',   5,  3, 45210, null),
      ('3ฒล 4545', 'in_progress',   20, 6, 121000, null),
      ('ฆฆ 5050',  'completed',     28, 9, 156780, 0),
      ('1ขบ 3030', 'completed',     8,  1, 18990, 1000),
      ('ก 1234',   'received',      1,  1, 850, null)
    ) as x(plate, status, hours, scenario, mileage, paid)
    join public.vehicles v on v.plate_number = x.plate
  loop
    select * into sc from seed_scenarios where code = r.scenario;
    insert into public.jobs (vehicle_id, customer_id, received_at, mileage_in, customer_complaint,
                             inspection_report, status, created_at)
    values (r.id, r.customer_id, now() - r.hours * interval '1 hour',
            -- Always above the car's last recorded mileage.
            coalesce((select max(j.mileage_in) from public.jobs j where j.vehicle_id = r.id), r.mileage)
              + 800 + floor(random() * 2500)::int,
            sc.complaint,
            case when r.status in ('received', 'inspecting') then null else sc.inspection end,
            r.status, now() - r.hours * interval '1 hour')
    returning id into v_job;

    if r.status not in ('received', 'inspecting') then
      insert into public.job_items (job_id, type, description, quantity, unit_price, sort_order)
      select v_job, (e.item ->> 'type')::public.job_item_type, e.item ->> 'description',
             (e.item ->> 'quantity')::numeric, (e.item ->> 'unit_price')::numeric, e.ord::int
      from jsonb_array_elements(sc.items) with ordinality as e(item, ord);
    end if;

    if r.status = 'completed' then
      v_invoice := private.issue_invoice(v_job, 0, 0, false, now() - interval '1 hour');
      if r.paid > 0 then
        insert into public.payments (invoice_id, amount, method, note)
        values (v_invoice.id, r.paid, 'cash', 'มัดจำ');
      end if;
    end if;
  end loop;
end;
$$;

-- One cancelled visit (customer decided not to repair).
insert into public.jobs (vehicle_id, customer_id, received_at, mileage_in, customer_complaint, status, created_at)
select v.id, v.customer_id, now() - interval '12 days',
       (select max(j.mileage_in) + 1200 from public.jobs j where j.vehicle_id = v.id),
       'ประตูหลังขวาเปิดไม่ออก', 'cancelled', now() - interval '12 days'
from public.vehicles v where v.plate_number = 'ฒต 3210';

-- "Service due soon" on the dashboard: last service visits due within 14 days or overdue.
with last_service as (
  select distinct on (j.vehicle_id) j.id, j.vehicle_id
  from public.jobs j
  where j.next_service_date is not null and j.reminder_status = 'pending'
  order by j.vehicle_id, j.received_at desc
), picked as (
  select ls.id, row_number() over (order by ls.vehicle_id) as n
  from last_service ls
)
update public.jobs j
set next_service_date = current_date + (array[-12, -5, -1, 0, 3, 7, 10, 13])[p.n],
    reminder_status = case when p.n = 2 then 'notified'::public.reminder_status else 'pending' end
from picked p
where j.id = p.id and p.n <= 8;

-- Handwritten bills: the number from the paper bill book ("book/number"), in date order.
with numbered as (
  select id, row_number() over (order by issued_at) - 1 as n from public.invoices
)
update public.invoices i
set paper_number = (1 + n / 50) || '/' || lpad((1 + n % 50)::text, 3, '0')
from numbered where numbered.id = i.id;

drop table seed_scenarios;
