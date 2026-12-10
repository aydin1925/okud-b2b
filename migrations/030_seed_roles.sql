-- ==========================================
-- OKUD Migration 030 — Rol referans verisi
--
-- SORUN: `roles` tablosunu hiçbir migration doldurmuyordu. Geliştirme
-- veritabanındaki dört rol bir ara elle eklenmiş. Yani temiz bir sunucuda
-- `npm run migrate` sonrası tablo BOŞ kalıyor ve ilk kurum oluşturma
-- "Sistem hatası: company_admin rolü tanımlı değil" ile patlıyor
-- (services/CompanyService.js). Hiç kimse kurum açamadığı için sistem
-- hiç çalışmıyor.
--
-- Bu açık, test altyapısı kurulurken (temiz DB'ye migration uygulayınca)
-- ortaya çıktı — 2026-12-10.
--
-- INSERT IGNORE: rolleri zaten elle eklemiş olan geliştirme/mevcut
-- veritabanlarında hiçbir şeyi değiştirmez, yalnızca eksikleri tamamlar.
-- (roles.name UNIQUE — migration 001.)
--
-- id'ler açıkça veriliyor: uygulama rolü ADIYLA arıyor, ama
-- scripts/seed-demo.js ve testler company_admin için 1 varsayıyor.
--
-- NOT: `permissions` ve `role_permissions` tabloları henüz hiçbir kod
-- tarafından okunmuyor (yarım kalmış RBAC altyapısı). Yetki kontrolü
-- rol ADI üzerinden yapılıyor (utils/constants.js MANAGER_ROLE_NAMES).
-- O yüzden burada doldurulmuyorlar.
-- ==========================================

INSERT IGNORE INTO roles (id, name, display_name, description) VALUES
  (1, 'company_admin',     'Kurum Yöneticisi', 'Kurumun tam yetkili yöneticisi: üye, sözleşme, iş ortaklığı.'),
  (2, 'company_moderator', 'Kurum Moderatörü', 'Filo ve belge işlemlerini yürütür; iş ortaklığı kuramaz.'),
  (3, 'driver',            'Şoför',            'Kendi belgelerini yükler, davet koduyla filoya katılır.'),
  (4, 'vehicle_owner',     'Araç Sahibi',      'Aracının belgelerini yükler ve yönetir.');
