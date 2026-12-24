import { useEffect, useState } from 'react';
import { Linking, Share, StyleSheet, Text } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize } from '@tarim/ui';
import { SITE_ADRESI } from '../home/cizim';
import { currentApiUrl } from '../session';
import { kurulumMetni } from './model';

/**
 * Sensörün ölçümü uygulamaya nasıl gönderdiğini anlatır. Bağlantı bilgileri (yalnız anahtar üretilince görünür)
 * verilirse kopyalanabilir ve kurulumu yapacak kişiye paylaşılabilir.
 */
export function VeriGonderme({ bilgi }: { bilgi?: { cihazId: string; kod: string } }) {
  const [adres, setAdres] = useState('');
  useEffect(() => {
    void currentApiUrl().then((a) => setAdres(`${(a ?? '').replace(/\/$/, '')}/iot/olcum`));
  }, []);
  const metin = bilgi ? kurulumMetni(adres, bilgi.cihazId, bilgi.kod) : null;
  return (
    <Card style={styles.kart} testID="veri-gonderme">
      <Text style={styles.baslik}>Sensör verisi buraya nasıl gelir?</Text>
      <Text style={styles.yazi}>
        1. Sensörün internete çıkması gerekir: Wi-Fi, SIM kart ya da bir ağ geçidi ile.
      </Text>
      <Text style={styles.yazi}>
        2. "Cihaz ekle" ile sensörünü kaydet. Sana bir cihaz kimliği ve gönderme kodu verilir.
      </Text>
      <Text style={styles.yazi}>
        3. Bu bilgileri sensörün ya da ağ geçidinin ayarına yaz. Ayarda "HTTP", "webhook" ya da
        "veri gönderme adresi" diye geçer. Kurulumu satıcı yapıyorsa bilgileri ona ilet.
      </Text>
      <Text style={styles.yazi}>
        4. Sensör 15-60 dakikada bir ölçüm gönderir. İlk ölçüm gelince burada görünür ve İkiz Tarım
        açılır.
      </Text>
      <Text style={styles.kucuk}>
        Toprak nemi, toprak ve hava sıcaklığı, yağış ve konum gönderilebilir. Yalnız kendi
        uygulamasıyla çalışan, dışarı veri vermeyen sensörler bağlanamaz; almadan önce satıcıya
        "HTTP ile veri gönderiyor mu?" diye sor.
      </Text>
      {metin ? (
        <>
          <Text style={styles.kod} selectable testID="veri-gonderme-bilgi">
            {metin}
          </Text>
          <Button
            label="Kurulum bilgisini gönder"
            onPress={() => void Share.share({ message: metin }).catch(() => undefined)}
            testID="veri-gonderme-paylas"
          />
        </>
      ) : null}
      <Button
        label="Kurulum rehberini aç"
        variant="secondary"
        onPress={() => void Linking.openURL(`${SITE_ADRESI}/cihaz.html`)}
        testID="cihaz-rehber"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  kart: { gap: 8 },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.row, color: colors.ink },
  yazi: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  kod: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 18,
    color: colors.forest,
    backgroundColor: colors.pistachio,
    borderRadius: 10,
    padding: 10,
  },
});
