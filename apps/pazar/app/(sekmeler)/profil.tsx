import { useRouter } from 'expo-router';
import { puanYazi } from '../../src/bicim';
import { useOturum } from '../../src/oturum';
import { Dugme, Kart, Not, Rozet, Sayfa, Yazi } from '../../src/ui';

const ROL = { ciftci: 'Çiftçi', esnaf: 'Esnaf', bayi: 'Bayi' } as const;
const DURUM = { 'onay-bekliyor': 'Onay bekliyor', onayli: 'Onaylı', askida: 'Askıda' } as const;

export default function Profil() {
  const router = useRouter();
  const { profil, cikis } = useOturum();
  const p = profil?.profil;
  return (
    <Sayfa>
      {p ? (
        <Kart>
          <Rozet ton={p.durum === 'onayli' ? 'yesil' : p.durum === 'askida' ? 'kirmizi' : 'bugday'}>
            {DURUM[p.durum]}
          </Rozet>
          <Yazi kalin>{p.isletmeAdi ?? ROL[p.rol]}</Yazi>
          <Yazi>
            {ROL[p.rol]} · {p.district ? `${p.district}, ` : ''}
            {p.province}
          </Yazi>
          <Yazi soluk>Puanınız: {puanYazi(profil!.puan)}</Yazi>
          {profil?.urunlerim.length ? (
            <Yazi soluk>
              Tarım Pusula ürünleriniz: {profil.urunlerim.map((u) => u.ad).join(', ')}
            </Yazi>
          ) : null}
        </Kart>
      ) : null}
      {p?.durum === 'askida' ? (
        <Not>
          Hesabınız şikâyet nedeniyle pazarda askıya alındı. Bilgi için Tarım Pusula destek hattına
          yazın.
        </Not>
      ) : null}
      <Dugme etiket="Profili düzenle" tur="ikinci" onPress={() => router.push('/profil-olustur')} />
      <Dugme etiket="Çıkış yap" tur="yazi" onPress={() => void cikis()} />
      <Yazi soluk>
        Pusula Pazar, Tarım Pusula hesabınızla çalışır. Tarlalarınız ve ürünleriniz oradan gelir;
        size uygun talepler bu bilgiye göre sıralanır.
      </Yazi>
    </Sayfa>
  );
}
