# Mini CRM — Kullanıcı Kılavuzu

## 1. Giriş

Mini CRM, küçük işletmelerin müşteri bilgilerini,
satış tekliflerini ve kullanıcı hesaplarını merkezi
bir sistem üzerinden yönetmesini sağlayan bir
web uygulamasıdır.

Uygulamanın kullanıcı arayüzü Türkçe olarak
hazırlanmıştır.

## 2. Sisteme Erişim

Yerel üretim ortamına aşağıdaki adres üzerinden
erişilebilir:

https://localhost:8443/login

Kurulum işlemleri için
[Deployment Guide](deployment-guide.md)
dokümanına başvurulabilir.

## 3. Kullanıcı Rolleri

Sistemde iki kullanıcı rolü bulunmaktadır.

| Yetki                         | Yönetici | Satış Personeli |
| ----------------------------- | -------- | --------------- |
| Kontrol panelini görüntüleme  | Evet     | Evet            |
| Müşterileri görüntüleme       | Evet     | Evet            |
| Müşteri ekleme ve düzenleme   | Evet     | Evet            |
| Müşteri arşivleme             | Evet     | Hayır           |
| Teklif oluşturma ve düzenleme | Evet     | Evet            |
| Teklif durumunu güncelleme    | Evet     | Evet            |
| Kullanıcı yönetimi            | Evet     | Hayır           |
| Şirket ayarlarını yönetme     | Evet     | Hayır           |
| Kendi profilini görüntüleme   | Evet     | Evet            |

Yetkilendirme işlemleri sunucu tarafında
kontrol edilmektedir.

## 4. Sisteme Giriş

Kullanıcı, kendisine tanımlanan e-posta adresi
ve parola ile sisteme giriş yapabilir.

1. E-posta adresinizi giriniz.
2. Parolanızı giriniz.
3. Giriş yap düğmesine tıklayınız.

Başarılı giriş sonrasında kontrol paneli açılır.

Hatalı giriş denemelerinde sistem kullanıcıya
uygun bir hata mesajı gösterir.

Art arda yapılan başarısız giriş denemeleri
geçici hesap kilitlenmesine neden olabilir.

![Giriş ekranı](screenshots/01-login.png)

## 5. Kontrol Paneli

Kontrol paneli, müşteri ve teklif verilerinin
genel durumunu görüntülemek için kullanılır.

Bu ekran üzerinden:

- Müşteri istatistikleri,
- Teklif istatistikleri,
- Teklif tutarları,
- Teklif durumlarının dağılımı,
- Aylık teklif eğilimleri,
- Son müşteri ve teklif kayıtları

görüntülenebilir.

Veriler mevcut müşteri ve teklif kayıtları
üzerinden hesaplanmaktadır.

![Kontrol paneli](screenshots/02-dashboard.png)

## 6. Müşteri Yönetimi

### 6.1. Müşteri Listesi

Müşteriler bölümünde sistemde kayıtlı
müşteriler görüntülenebilir.

Kullanıcılar arama, filtreleme, sıralama
ve sayfalama özelliklerinden yararlanabilir.

![Müşteri listesi](screenshots/03-customers.png)

### 6.2. Müşteri Detayları

Bir müşteri seçildiğinde ilgili müşterinin
bilgileri ve teklif geçmişi görüntülenebilir.

![Müşteri detayları](screenshots/04-customer-details.png)

### 6.3. Yeni Müşteri Oluşturma

Yeni müşteri oluşturmak için:

1. Müşteriler bölümünü açınız.
2. Yeni müşteri oluşturma işlemini başlatınız.
3. Müşteri bilgilerini giriniz.
4. Formu kaydediniz.

Müşteri bilgileri şunları içerebilir:

- Ad ve soyad.
- Şirket adı.
- E-posta adresi.
- Telefon numarası.

Girilen bilgiler sistem tarafından doğrulanır.

![Yeni müşteri formu](screenshots/05-customer-form.png)

### 6.4. Müşteri Düzenleme

Mevcut bir müşteri kaydı açılarak müşteri
bilgileri güncellenebilir.

Kayıt başka bir kullanıcı tarafından
değiştirilmişse sistem çakışma uyarısı
gösterebilir.

Bu durumda güncel kayıt yeniden yüklenmeli
ve düzenleme işlemi tekrarlanmalıdır.

### 6.5. Müşteri Arşivleme

Müşteri arşivleme işlemi yalnızca yönetici
rolüne sahip kullanıcılar tarafından yapılabilir.

Arşivleme işlemi müşteri kaydını kalıcı
olarak silmez.

Mevcut teklif geçmişi korunur.

Arşivlenmiş müşteriler için yeni teklif
oluşturulamaz.

## 7. Teklif Yönetimi

### 7.1. Teklif Listesi

Teklifler bölümünde müşterilere ait satış
teklifleri görüntülenebilir.

Teklif referansı, müşteri bilgileri,
teklif durumu ve toplam tutar gibi
bilgiler incelenebilir.

![Teklif listesi](screenshots/06-quotations.png)

### 7.2. Teklif Detayları

Bir teklif seçildiğinde teklifin detayları
ve ilgili teklif kalemleri görüntülenebilir.

Toplam tutar, teklif kalemleri üzerinden
sistem tarafından hesaplanır.

![Teklif detayları](screenshots/07-quotation-details.png)

### 7.3. Yeni Teklif Oluşturma

Yeni teklif oluşturmak için:

1. Teklifler bölümünü açınız.
2. Yeni teklif oluşturma işlemini başlatınız.
3. Aktif bir müşteri seçiniz.
4. Teklif kalemlerini ekleyiniz.
5. Miktar ve birim fiyat bilgilerini giriniz.
6. Hesaplanan toplam tutarı kontrol ediniz.
7. Teklifi kaydediniz.

Yeni teklifler taslak durumunda oluşturulur.

![Yeni teklif formu](screenshots/08-quotation-form.png)

### 7.4. Teklif Durumları

| Durum                   | Açıklama                                     |
| ----------------------- | -------------------------------------------- |
| Taslak (Draft)          | Hazırlanmakta olan teklif                    |
| Gönderildi (Sent)       | Müşteriye sunulmuş olarak işaretlenen teklif |
| Kabul Edildi (Accepted) | Müşteri tarafından kabul edilen teklif       |
| Reddedildi (Rejected)   | Müşteri tarafından reddedilen teklif         |

Desteklenen durum geçişleri:

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Sent
    Sent --> Accepted
    Sent --> Rejected
```

Taslak teklifler düzenlenebilir.

Kabul edilen veya reddedilen teklifler
mevcut iş kuralları kapsamında son
duruma ulaşmış kabul edilir.

Gönderildi durumuna geçiş, teklifin
otomatik olarak e-posta ile gönderildiği
anlamına gelmez.

### 7.5. Teklif Tutarı

Her teklif kaleminin tutarı miktar ve
birim fiyat üzerinden hesaplanır.

Teklifin toplam tutarı, teklif kalemlerinin
hesaplanan tutarlarının toplamıdır.

Para birimi Türk lirasıdır (TRY).

## 8. Kullanıcı Yönetimi

Kullanıcı yönetimi yalnızca yönetici
rolüne sahip hesaplar tarafından kullanılabilir.

Yönetici aşağıdaki işlemleri gerçekleştirebilir:

- Kullanıcı hesaplarını görüntüleme.
- Yeni kullanıcı oluşturma.
- Kullanıcı bilgilerini düzenleme.
- Kullanıcı rolünü güncelleme.
- Kullanıcı hesabını devre dışı bırakma.

Yeni kullanıcı oluşturulurken sistemin
parola güvenlik kurallarına uyulmalıdır.

Sistem, son aktif yönetici hesabının
devre dışı bırakılmasını veya yönetici
yetkisinin kaldırılmasını engeller.

![Kullanıcı yönetimi](screenshots/09-users.png)

## 9. Şirket Ayarları

Yönetici kullanıcılar şirket ayarları
bölümünden şirket bilgilerini güncelleyebilir.

Güncellenebilen temel bilgiler:

- Şirket adı.
- İletişim e-posta adresi.

Dil ve para birimi mevcut uygulama
kapsamında sabittir.

![Şirket ayarları](screenshots/10-settings.png)

## 10. Kullanıcı Profili

Profilim ekranında oturum açmış
kullanıcının hesap bilgileri görüntülenebilir.

Profil ekranı mevcut sürümde hesap
bilgilerini görüntülemek amacıyla kullanılır.

![Kullanıcı profili](screenshots/11-profile.png)

## 11. Mobil Kullanım

Mini CRM, farklı ekran boyutlarına uyum
sağlayan duyarlı bir web arayüzüne sahiptir.

Uygulamaya mobil cihazların web
tarayıcıları üzerinden erişilebilir.

Yerel üretim ortamı yalnızca yerel
bilgisayar erişimi için yapılandırılmıştır.

Genel internet erişimi ayrı bulut
dağıtım aşamasında sağlanacaktır.

![Mobil görünüm](screenshots/12-mobile.png)

## 12. Güvenli Çıkış

Kullanıcı, işlemlerini tamamladıktan sonra
sistemden çıkış yapmalıdır.

Çıkış işlemi ilgili hesabın mevcut
oturumlarını geçersiz kılar.

Ortak kullanılan bilgisayarlarda oturumun
açık bırakılmaması önerilir.

## 13. Sık Karşılaşılan Sorunlar

| Sorun                           | Önerilen Çözüm                                  |
| ------------------------------- | ----------------------------------------------- |
| Sisteme giriş yapılamıyor       | E-posta ve parola bilgilerini kontrol ediniz.   |
| Hesap geçici olarak kilitlendi  | Kilit süresinin sona ermesini bekleyiniz.       |
| Yetkisiz erişim uyarısı         | Kullanıcı rolünüzü kontrol ediniz.              |
| Kayıt güncelleme çakışması      | Güncel kaydı yeniden yükleyiniz.                |
| Arşivlenmiş müşteri seçilemiyor | Aktif bir müşteri seçiniz.                      |
| Uygulamaya erişilemiyor         | Uygulama hizmetinin çalıştığını kontrol ediniz. |

## 14. Mevcut Sürümün Sınırları

Mini CRM mevcut MVP kapsamında:

- Müşteri yönetimi,
- Teklif yönetimi,
- Kontrol paneli,
- Kullanıcı yönetimi,
- Şirket ayarları

özelliklerini sağlamaktadır.

Otomatik e-posta gönderimi, kullanıcı
tarafından parola sıfırlama ve gelişmiş
raporlama mevcut sürümün kapsamı dışındadır.

## 15. Teknik Destek ve Dokümantasyon

Kurulum ve teknik bilgiler için:

- [Project README](../README.md)
- [System Architecture](system-architecture.md)
- [API Reference](api-reference.md)
- [Deployment Guide](deployment-guide.md)
- [Documentation Index](README.md)

Bu kılavuz Mini CRM uygulamasının
mevcut yerel üretim sürümü için hazırlanmıştır.
