-- Text normalization and document numbers.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- สระอำ typed as nikhahit + sara aa (with or without a tone mark) equals ำ.
select is(normalize_thai('น' || chr(3661) || chr(3634)), 'นำ', 'ํ + า becomes ำ');
select is(normalize_thai('น' || chr(3661) || chr(3657) || chr(3634) || 'มัน'), 'น้ำมัน', 'ํ + tone + า becomes tone + ำ');
select is(normalize_thai('น' || chr(3635) || chr(3657) || 'มัน'), 'น้ำมัน', 'ำ + tone becomes tone + ำ');
select is(normalize_thai('๐๑๒๓๔๕๖๗๘๙'), '0123456789', 'Thai digits become Arabic digits');
select is(normalize_search_text('  Toyota   VIOS '), 'toyota vios', 'search text: lower case, single spaces, trimmed');
select is(normalize_search_text('   '), null, 'blank search text is NULL');

select is(normalize_phone('081-234-5678'), '0812345678', 'phone: dashes removed');
select is(normalize_phone('+66 81 234 5678'), '0812345678', 'phone: +66 mobile → 0');
select is(normalize_phone('+66 2 123 4567'), '021234567', 'phone: +66 landline → 0');
select is(normalize_phone('+66 81 234'), '081234', 'phone: typed +66 with part of a number → 0');
select is(normalize_phone('6681234'), '6681234', 'phone: short number without + is not assumed to be +66');
select is(normalize_phone('๐๘๑ ๒๓๔ ๕๖๗๘'), '0812345678', 'phone: Thai digits');
select is(normalize_phone('ไม่มี'), null, 'phone without digits is NULL');

select is(normalize_plate('1กข 1234'), '1กข1234', 'plate: space removed');
select is(normalize_plate(' 1 กข-1234 '), '1กข1234', 'plate: spaces and dash removed');
select is(normalize_vin(' mr0 fz22g-12 '), 'MR0FZ22G12', 'VIN: upper case, no spaces/dashes');

select is(escape_like('50%_off\'), '50\%\_off\\', 'LIKE wildcards are escaped');

-- Document numbers restart monthly in BANGKOK time and never truncate.
select is(private.next_document_number('TST', '2030-10-31T16:59:59Z'), 'TST-203010-0001', 'Oct 31 23:59 Bangkok is October');
select is(private.next_document_number('TST', '2030-10-31T17:00:00Z'), 'TST-203011-0001', 'Oct 31 17:00 UTC is already November in Bangkok');
select is(private.next_document_number('TST', '2030-10-15T00:00:00Z'), 'TST-203010-0002', 'October counter continues');
update private.document_counters set last_value = 9998 where prefix = 'TST' and period = '203010';
select is(private.next_document_number('TST', '2030-10-15'), 'TST-203010-9999', 'number 9999');
select is(private.next_document_number('TST', '2030-10-15'), 'TST-203010-10000', 'number 10000 is not truncated');

select * from finish();
rollback;
