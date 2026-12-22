'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { Badge, Button, card, DataTable, h2, Message, PageTitle } from '../ui';

interface Basvuru {
  userId: string;
  rol: string;
  isletmeAdi: string | null;
  vergiNo: string | null;
  province: string;
  district: string | null;
  durum: 'onay-bekliyor' | 'onayli' | 'askida';
  createdAt: string;
}
interface Sikayet {
  id: string;
  hedefTur: string;
  hedefId: string;
  hedefKullanici: string | null;
  neden: string;
  aciklama: string | null;
  durum: 'acik' | 'incelendi';
  createdAt: string;
  hedefAd: string | null;
  hedefPazarDurum: string | null;
  kisiyeSikayet: number;
  konu: string | null;
}
interface Mesaj {
  gonderen: string;
  metin: string;
  createdAt: string;
}

const NEDEN: Record<string, string> = {
  dolandiricilik: 'Dolandırıcılık',
  uygunsuz: 'Uygunsuz içerik',
  yaniltici: 'Yanıltıcı bilgi',
  taciz: 'Taciz',
  diger: 'Diğer',
};
const HEDEF: Record<string, string> = {
  ilan: 'İlan',
  talep: 'Talep',
  sohbet: 'Sohbet',
  hizmet: 'Arazime Bakan',
  kiralik: 'Kiralık arazi',
};
const DURUM: Record<string, string> = {
  'onay-bekliyor': 'Onay bekliyor',
  onayli: 'Onaylı',
  askida: 'Askıda',
};

/**
 * Pusula Pazar yönetimi (yalnız yönetici, ikinci adım gerekir): esnaf/bayi başvurularını onaylama ya da askıya
 * alma, şikâyet inceleme. Telefon numarası bu ekranda gösterilmez; kişi adı/işletme adıyla çalışılır.
 */
export default function PazarYonetim() {
  const [basvurular, setBasvurular] = useState<Basvuru[]>([]);
  const [sikayetler, setSikayetler] = useState<Sikayet[]>([]);
  const [mesajlar, setMesajlar] = useState<Mesaj[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const yukle = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([
        api<Basvuru[]>('GET', '/pazar/yonetim/basvurular'),
        api<Sikayet[]>('GET', '/pazar/yonetim/sikayetler'),
      ]);
      setBasvurular(b);
      setSikayetler(s);
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof ApiError ? e.message : 'Liste alınamadı' });
    }
  }, []);
  useEffect(() => {
    void yukle();
  }, [yukle]);

  const calistir = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setMsg({ kind: 'ok', text: ok });
      await yukle();
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof ApiError ? e.message : 'İşlem yapılamadı' });
    }
  };
  const durumYaz = (userId: string, durum: Basvuru['durum']) =>
    calistir(
      () => api('POST', `/pazar/yonetim/${userId}/durum`, { durum }),
      `Hesap durumu: ${DURUM[durum]}`,
    );

  return (
    <>
      <PageTitle title="Pusula Pazar" trail={['Pusula Pazar']} />
      {msg ? <Message kind={msg.kind}>{msg.text}</Message> : null}
      <section style={card}>
        <h2 style={h2}>
          Esnaf ve bayi başvuruları · {basvurular.filter((b) => b.durum === 'onay-bekliyor').length}{' '}
          bekliyor
        </h2>
        <DataTable
          testId="pazar-basvuru"
          searchLabel="Başvuru ara"
          searchKeys={['isletme', 'il']}
          empty="Başvuru yok."
          columns={[
            { key: 'isletme', title: 'İşletme', sortable: true },
            { key: 'rol', title: 'Tür', filter: true },
            { key: 'vergi', title: 'Vergi no' },
            { key: 'il', title: 'Yer', sortable: true },
            {
              key: 'durum',
              title: 'Durum',
              filter: true,
              render: (r) => (
                <Badge tone={r['durum'] === 'Onaylı' ? 'ok' : 'draft'}>{String(r['durum'])}</Badge>
              ),
            },
          ]}
          rows={basvurular.map((b) => ({
            id: b.userId,
            isletme: b.isletmeAdi ?? '-',
            rol: b.rol === 'bayi' ? 'Bayi' : 'Esnaf',
            vergi: b.vergiNo ?? '-',
            il: b.district ? `${b.district}, ${b.province}` : b.province,
            durum: DURUM[b.durum] ?? b.durum,
          }))}
          actions={(r) => {
            const b = basvurular.find((x) => x.userId === r.id);
            if (!b) return null;
            return (
              <>
                {b.durum !== 'onayli' ? (
                  <Button
                    small
                    testId="pazar-onayla"
                    onClick={() => void durumYaz(b.userId, 'onayli')}
                  >
                    Onayla
                  </Button>
                ) : null}{' '}
                {b.durum !== 'askida' ? (
                  <Button
                    small
                    variant="secondary"
                    testId="pazar-askiya-al"
                    onClick={() => void durumYaz(b.userId, 'askida')}
                  >
                    Askıya al
                  </Button>
                ) : null}
              </>
            );
          }}
        />
      </section>

      <section style={card}>
        <h2 style={h2}>Şikâyetler · {sikayetler.filter((s) => s.durum === 'acik').length} açık</h2>
        <DataTable
          testId="pazar-sikayet"
          searchLabel="Şikâyet ara"
          searchKeys={['konu', 'kisi']}
          empty="Şikâyet yok."
          columns={[
            { key: 'tarih', title: 'Tarih', sortable: true },
            { key: 'tur', title: 'Hedef', filter: true },
            { key: 'konu', title: 'Konu', sortable: true },
            { key: 'kisi', title: 'Şikâyet edilen' },
            { key: 'neden', title: 'Neden', filter: true },
            { key: 'sayi', title: 'Aynı kişiye', sortable: true },
            { key: 'durum', title: 'Durum', filter: true },
          ]}
          rows={sikayetler.map((s) => ({
            id: s.id,
            tarih: new Date(s.createdAt).toLocaleDateString('tr-TR'),
            tur: HEDEF[s.hedefTur] ?? s.hedefTur,
            konu: s.konu ?? '-',
            kisi: `${s.hedefAd ?? '-'}${s.hedefPazarDurum === 'askida' ? ' (askıda)' : ''}`,
            neden: `${NEDEN[s.neden] ?? s.neden}${s.aciklama ? `: ${s.aciklama}` : ''}`,
            sayi: String(s.kisiyeSikayet),
            durum: s.durum === 'acik' ? 'Açık' : 'İncelendi',
          }))}
          actions={(r) => {
            const s = sikayetler.find((x) => x.id === r.id);
            if (!s) return null;
            return (
              <>
                {s.hedefTur === 'sohbet' ? (
                  <Button
                    small
                    variant="secondary"
                    onClick={() =>
                      void api<Mesaj[]>('GET', `/pazar/yonetim/sikayetler/${s.id}/mesajlar`)
                        .then(setMesajlar)
                        .catch(() => setMsg({ kind: 'error', text: 'Mesajlar alınamadı' }))
                    }
                  >
                    Mesajlar
                  </Button>
                ) : null}{' '}
                {s.hedefTur === 'ilan' ? (
                  <Button
                    small
                    variant="secondary"
                    onClick={() =>
                      void calistir(
                        () => api('POST', `/pazar/yonetim/ilanlar/${s.hedefId}/kaldir`),
                        'İlan yayından kaldırıldı',
                      )
                    }
                  >
                    İlanı kaldır
                  </Button>
                ) : null}{' '}
                {s.hedefTur === 'talep' ? (
                  <Button
                    small
                    variant="secondary"
                    testId="pazar-talep-kaldir"
                    onClick={() =>
                      void calistir(
                        () => api('POST', `/pazar/yonetim/talepler/${s.hedefId}/kaldir`),
                        'Talep yayından kaldırıldı',
                      )
                    }
                  >
                    Talebi kaldır
                  </Button>
                ) : null}{' '}
                {s.hedefKullanici ? (
                  <Button
                    small
                    variant="secondary"
                    onClick={() => void durumYaz(s.hedefKullanici!, 'askida')}
                  >
                    Kişiyi askıya al
                  </Button>
                ) : null}{' '}
                {s.durum === 'acik' ? (
                  <Button
                    small
                    testId="pazar-incelendi"
                    onClick={() =>
                      void calistir(
                        () => api('POST', `/pazar/yonetim/sikayetler/${s.id}/incelendi`),
                        'Şikâyet incelendi olarak işaretlendi',
                      )
                    }
                  >
                    İncelendi
                  </Button>
                ) : null}
              </>
            );
          }}
        />
      </section>

      {mesajlar ? (
        <section style={card}>
          <h2 style={h2}>Şikâyet edilen sohbetin son mesajları</h2>
          {mesajlar.map((m, i) => (
            <p key={i} style={{ margin: '4px 0' }}>
              <strong>{m.gonderen}:</strong> {m.metin}
            </p>
          ))}
          <Button small variant="secondary" onClick={() => setMesajlar(null)}>
            Kapat
          </Button>
        </section>
      ) : null}
    </>
  );
}
