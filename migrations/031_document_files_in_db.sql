-- 031: Belge dosyalarını diskte değil veritabanında saklar.
--
-- Neden: Hostinger'ın yönetilen Node.js ortamında proje klasörü her deploy'da
-- yeniden kuruluyor; çalışma anında yazılan dosyalar kayboluyor (Hostinger
-- desteğinin yazılı cevabı). uploads/ klasöründeki belgelerin başka kopyası
-- olmadığı için tek güvenli yer veritabanı.
--
-- Neden parçalı: MySQL'in max_allowed_packet ayarı tek bir sorgunun boyutunu
-- sınırlar ve paylaşımlı hostingde bu ayara erişilemez. Geliştirme makinesinde
-- değeri 1 MB, yükleme sınırı ise 5 MB — tek parça BLOB yazmak orada bile
-- başarısız olurdu. Dosyayı 256 KB'lık parçalara bölerek sunucunun ayarından
-- tamamen bağımsız hale geliyoruz.
--
-- Neden ayrı tablo: documents tablosu sürekli sorgulanıyor (profil durumu
-- hesaplama, listeler, JOIN'ler). Dosya baytlarını aynı tabloya koymak bu
-- sorguları ağırlaştırırdı. Baytlar yalnızca belge görüntülenirken okunur.

CREATE TABLE IF NOT EXISTS document_file_chunks (
  document_id  INT               NOT NULL,
  chunk_index  SMALLINT UNSIGNED NOT NULL,
  bytes        MEDIUMBLOB        NOT NULL,
  PRIMARY KEY (document_id, chunk_index),
  CONSTRAINT fk_document_file_chunks_document
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- file_path artık yazılmıyor: dosya diskte değil. Kolon, henüz taşınmamış
-- eski kayıtların izi olarak kalıyor ve NULL kabul ediyor.
ALTER TABLE documents
  MODIFY COLUMN file_path VARCHAR(500) NULL;

-- Bütünlük kontrolü: parçalar birleştirildiğinde dosyanın bozulmadığını
-- doğrulamak için. Taşınan eski kayıtlarda da doldurulur.
ALTER TABLE documents
  ADD COLUMN file_sha256 CHAR(64) NULL AFTER file_size;
