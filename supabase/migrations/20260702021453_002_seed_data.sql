/*
# Seed Data untuk Testing

## Deskripsi
Menambahkan data awal untuk testing sistem:
- Divisi default
- User dengan berbagai role

## Data yang Ditambahkan:
1. Divisi: Umum, Keuangan, SDM, Perencanaan
2. Note: User akan dibuat melalui auth system secara otomatis
*/

-- Insert test divisions
INSERT INTO divisions (id, name, code, description) VALUES
  (gen_random_uuid(), 'Bagian Umum', 'UM', 'Bagian administrasi dan ketatausahaan'),
  (gen_random_uuid(), 'Bagian Keuangan', 'KEU', 'Bagian pengelolaan keuangan'),
  (gen_random_uuid(), 'Bagian Perencanaan', 'REN', 'Bagian perencanaan dan evaluasi'),
  (gen_random_uuid(), 'Bagian SDM', 'SDM', 'Bagian sumber daya manusi')
ON CONFLICT (code) DO NOTHING;